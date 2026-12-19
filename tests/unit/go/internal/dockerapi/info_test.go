package dockerapi_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/zedensix/homerun/internal/dockerapi"
)

func TestSystemInfoSharesOneDaemonReadAcrossABurst(t *testing.T) {
	var infoReads, swarmInits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.HasSuffix(r.URL.Path, "/info"):
			infoReads.Add(1)
			time.Sleep(50 * time.Millisecond)
			_, _ = w.Write([]byte(`{"ServerVersion":"29.0.0","Swarm":{"NodeID":"node-1","LocalNodeState":"active","ControlAvailable":true}}`))
		case strings.HasSuffix(r.URL.Path, "/swarm/init"):
			swarmInits.Add(1)
			_, _ = w.Write([]byte(`"node-1"`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(server.Close)
	client := dockerapi.NewWithHTTP(server.Client(), server.URL+"/")

	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			info, err := client.SystemInfo(context.Background())
			if err != nil {
				t.Error(err)
				return
			}
			if info.Swarm.NodeID != "node-1" {
				t.Errorf("got %+v", info)
			}
		})
	}
	wg.Wait()
	if _, err := client.SystemInfo(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := infoReads.Load(); got != 1 {
		t.Fatalf("a burst and a read right after it should share one daemon read, got %d", got)
	}

	if err := client.InitSwarm(context.Background(), ""); err != nil {
		t.Fatal(err)
	}
	if _, err := client.SystemInfo(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := infoReads.Load(); got != 2 {
		t.Fatalf("a swarm init should drop the cached read, got %d daemon reads", got)
	}
}

func TestSystemInfoReturnsWhenTheCallerGivesUp(t *testing.T) {
	release := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		<-release
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{}`))
	}))
	t.Cleanup(func() {
		close(release)
		server.Close()
	})
	client := dockerapi.NewWithHTTP(server.Client(), server.URL+"/")

	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	if _, err := client.SystemInfo(ctx); err == nil {
		t.Fatal("a caller whose context ends should get an error, not wait on the daemon")
	}
}
