package deploy

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/zedensix/homerun/internal/dockerapi"
)

const (
	envFileHelper  = "alpine:3"
	envFileHost    = "/homerun-host"
	envFileTimeout = 60 * time.Second
)

// resolveImage resolves the image the workload runs: a registry pull, a
// rollback's revision image or a fresh git build.
func (r *run) resolveImage(ctx context.Context) (resolvedImage, error) {
	switch r.spec.Image.Kind {
	case "pull":
		r.progress.line(PhaseImage)
		return r.pullForDeploy(ctx)
	case "revision":
		r.progress.line(PhaseImage)
		return r.revisionImage(ctx)
	case "local-build", "docker-build", "agent-build":
		r.progress.line(PhaseSource)
		return r.buildImage(ctx)
	}
	return resolvedImage{}, fmt.Errorf("Unhandled deploy plan variant: %q", r.spec.Image.Kind)
}

// pull pulls ref, logging each layer's status only when it changes.
func (r *run) pull(ctx context.Context, ref string, auth *dockerapi.AuthConfig) error {
	r.progress.line("Pulling " + ref + "...")
	last := map[string]string{}
	return r.docker.PullImageEvents(ctx, ref, auth, func(id, status string) {
		if last[id] == status {
			return
		}
		last[id] = status
		if id != "" {
			r.progress.line(status + ": " + id)
		} else {
			r.progress.line(status)
		}
	})
}

// localDigest is the local image's registry digest and whether it's on this
// host at all.
func (r *run) localDigest(ctx context.Context, ref string) (string, bool) {
	inspected, err := r.docker.InspectImage(ctx, ref)
	if err != nil {
		return "", false
	}
	return inspected.Digest(), true
}

// ShouldSkipPull returns the log line explaining why the pull is skipped,
// or "" to pull.
func ShouldSkipPull(policy string, present bool) string {
	switch policy {
	case "never":
		if present {
			return "Pull policy is Never : using the image already on this host."
		}
		return "Pull policy is Never, and the image isn't on this host."
	case "missing":
		if present {
			return "Pull policy is If missing : the image is already on this host."
		}
	}
	return ""
}

// pullForDeploy resolves a bring-your-own-image deploy: honours the pull
// policy, goes through the mirror when scanning is on, and scans the result.
// Mirrors pullForDeploy in deploy/pull-step.ts.
func (r *run) pullForDeploy(ctx context.Context) (resolvedImage, error) {
	spec := r.spec.Image
	ref := spec.Image + ":" + spec.Tag
	local, present := r.localDigest(ctx, ref)
	if skip := ShouldSkipPull(spec.PullPolicy, present); skip != "" {
		r.progress.line(skip)
		if !present {
			return resolvedImage{}, fmt.Errorf("Pull policy is \"never\" and %s isn't on this host.", ref)
		}
		if err := r.scanTargets(ctx, ref, local); err != nil {
			return resolvedImage{}, err
		}
		return resolvedImage{digest: local, image: spec.Image, tag: spec.Tag}, nil
	}
	if spec.Scan != nil && spec.Mirror != nil {
		mirrored, ok, err := r.deployThroughMirror(ctx)
		if err != nil {
			return resolvedImage{}, err
		}
		if ok {
			return mirrored, nil
		}
	}
	if err := r.pull(ctx, ref, spec.Auth); err != nil {
		return resolvedImage{}, err
	}
	digest, _ := r.localDigest(ctx, ref)
	if err := r.scanTargets(ctx, ref, digest); err != nil {
		return resolvedImage{}, err
	}
	return resolvedImage{digest: digest, image: spec.Image, tag: spec.Tag}, nil
}

// DescribeRevision is the human summary of revision shown in a rollback's
// deploy log: its image ref, a shortened digest and, when known, its git ref
// and commit.
func DescribeRevision(revision Revision) string {
	commit := ""
	if revision.GitCommit != "" {
		ref := ""
		if revision.GitRef != "" {
			ref = revision.GitRef + "@"
		}
		commit = fmt.Sprintf(" (%s%s)", ref, shorten(revision.GitCommit, 7))
	}
	digest := ""
	if revision.Digest != "" {
		digest = " " + shorten(revision.Digest, 19)
	}
	return revision.ImageRef + digest + commit
}

// shorten truncates text to length characters, or returns it unchanged when
// it's already shorter.
func shorten(text string, length int) string {
	if len(text) <= length {
		return text
	}
	return text[:length]
}

// revisionImage locates the exact image a rollback or promote reuses, mirroring
// resolveRevisionImage in deploy/revision-step.ts.
func (r *run) revisionImage(ctx context.Context) (resolvedImage, error) {
	revision := *r.spec.Image.Revision
	r.progress.line(fmt.Sprintf("Redeploying the image of revision %s: %s", shorten(revision.ID, 8), DescribeRevision(revision)))
	r.progress.line("Skipping the build, the registry pull and the image scan: this exact image already ran here.")
	resolved, err := r.locateRevision(ctx, revision)
	if err != nil {
		return resolvedImage{}, err
	}
	r.result.ServiceImage = &ImageRef{Image: revision.Image, Tag: revision.Tag}
	return resolved, nil
}

// locateRevision resolves the exact image a rollback to revision reuses,
// verifying it's still present by digest or pulling it back by tag.
func (r *run) locateRevision(ctx context.Context, revision Revision) (resolvedImage, error) {
	image, tag := revision.Image, revision.Tag
	if revision.Digest != "" {
		pinned := resolvedImage{digest: revision.Digest, image: image, tag: tag + "@" + revision.Digest}
		if r.spec.Workload.Kind == "swarm" {
			return pinned, nil
		}
		short := image + "@" + shorten(revision.Digest, 19)
		if _, err := r.docker.InspectImage(ctx, image+"@"+revision.Digest); err == nil {
			r.progress.line("Found " + short + " on this host.")
			return pinned, nil
		}
		r.progress.line(short + " isn't on this host anymore, pulling it by digest...")
		if err := r.pull(ctx, pinned.ref(), r.spec.Image.Auth); err != nil {
			return resolvedImage{}, err
		}
		return pinned, nil
	}
	ref := image + ":" + tag
	inspected, err := r.docker.InspectImage(ctx, ref)
	if err == nil && (revision.ImageID == "" || inspected.ID == revision.ImageID) {
		r.progress.line("Found " + ref + " on this host.")
		return resolvedImage{image: image, tag: tag}, nil
	}
	if err == nil {
		return resolvedImage{}, fmt.Errorf("%s now points at a different image than this revision ran, and the revision has no digest to pull by. Redeploy to rebuild it instead.", ref)
	}
	return resolvedImage{}, fmt.Errorf("The image for this revision (%s) is no longer on this host and has no digest to pull by. Redeploy to rebuild it instead.", ref)
}

// helperRun is a finished helper container's exit code and output.
type helperRun struct {
	code     int
	stderr   string
	stdout   string
	timedOut bool
}

// runHelper runs a throwaway helper container to completion through
// dockerapi.RunHelper (pulled when missing, labelled for the janitor, always
// removed), reporting timedOut instead of an error when it outlives timeout.
func (r *run) runHelper(ctx context.Context, config dockerapi.HelperConfig, timeout time.Duration) (helperRun, error) {
	helperCtx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	result, err := r.docker.RunHelper(helperCtx, config)
	if err != nil {
		if ctx.Err() == nil && errors.Is(helperCtx.Err(), context.DeadlineExceeded) {
			return helperRun{timedOut: true}, nil
		}
		return helperRun{}, err
	}
	return helperRun{code: result.ExitCode, stderr: result.Stderr, stdout: result.Stdout}, nil
}

// readEnvFiles reads the service's env files from this host and merges them in
// order, a later file overriding an earlier one. Each is read through a
// throwaway container with the host root mounted read-only, since the worker
// usually runs in a container of its own. Mirrors readHostEnvFiles in
// deploy/env-file-step.ts.
func (r *run) readEnvFiles(ctx context.Context) ([][2]string, error) {
	var merged [][2]string
	for _, path := range r.spec.EnvFiles {
		r.progress.line("Reading env file " + path + "...")
		result, err := r.runHelper(ctx, dockerapi.HelperConfig{
			Binds: []string{"/:" + envFileHost + ":ro"},
			Cmd:   []string{"cat", envFileHost + path},
			Image: envFileHelper,
		}, envFileTimeout)
		if err != nil {
			return nil, err
		}
		if result.code != 0 || result.timedOut {
			detail := strings.TrimSpace(result.stderr)
			if detail != "" {
				return nil, fmt.Errorf("Couldn't read the env file %s on this host: %s", path, detail)
			}
			return nil, fmt.Errorf("Couldn't read the env file %s on this host.", path)
		}
		for _, pair := range ParseDotEnv(result.stdout) {
			merged = SetEnv(merged, pair[0], pair[1])
		}
	}
	return merged, nil
}

var envKey = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)

// ParseDotEnv mirrors parseDotEnv in src/lib/service/env-parse.ts: KEY=value lines,
// an optional export prefix and one layer of matching quotes, skipping blanks,
// comments and anything that isn't a valid assignment.
func ParseDotEnv(text string) [][2]string {
	var rows [][2]string
	for _, raw := range regexp.MustCompile(`\r?\n`).Split(text, -1) {
		line := strings.TrimSpace(raw)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		if rest, ok := strings.CutPrefix(line, "export "); ok {
			line = strings.TrimSpace(rest)
		}
		key, value, ok := strings.Cut(line, "=")
		key = strings.TrimSpace(key)
		if !ok || !envKey.MatchString(key) {
			continue
		}
		rows = append(rows, [2]string{key, unquote(strings.TrimSpace(value))})
	}
	return rows
}

// unquote strips one layer of matching single or double quotes from value.
func unquote(value string) string {
	if len(value) >= 2 {
		first, last := value[0], value[len(value)-1]
		if (first == '"' && last == '"') || (first == '\'' && last == '\'') {
			return value[1 : len(value)-1]
		}
	}
	return value
}
