// Package tunnel is Homerun's own server for Newt, Pangolin's site agent: it
// hands Newt a token, speaks the part of its websocket protocol a site needs,
// runs the WireGuard end of the tunnel in userspace, and reverse proxies the
// HTTP requests Traefik sends it to an address on the site's network.
package tunnel

import (
	"cmp"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"net/netip"
	"slices"
	"strconv"
	"strings"
	"time"

	"golang.org/x/crypto/curve25519"
)

// ServerIP is the tunnel address of this end, the one every site pings.
const ServerIP = "100.90.0.1"

// TargetHeader names the site and origin a proxied request goes to,
// "<newtId> <origin>", set by the Traefik middleware in front of the proxy.
const TargetHeader = "X-Homerun-Tunnel"

const (
	tokenLifetime   = 24 * time.Hour
	firstListenPort = 10000
)

// Site is one Newt allowed to connect, as the app hands it over: its
// credentials and the addresses on its network ("host:port") it reaches.
type Site struct {
	NewtID     string   `json:"newtId"`
	SecretHash string   `json:"secretHash"`
	Targets    []string `json:"targets"`
}

// Message is Newt's websocket envelope.
type Message struct {
	Type string `json:"type"`
	Data any    `json:"data"`
}

// TargetStrings renders targets the way Newt reads them, "listenPort:host:port",
// ordered by port.
func TargetStrings(ports map[string]int) []string {
	targets := make([]string, 0, len(ports))
	for target := range ports {
		targets = append(targets, target)
	}
	slices.SortFunc(targets, func(a, b string) int { return cmp.Compare(ports[a], ports[b]) })
	out := make([]string, 0, len(targets))
	for _, target := range targets {
		out = append(out, fmt.Sprintf("%d:%s", ports[target], target))
	}
	return out
}

// AssignPorts keeps the port of every target still wanted, gives each new one
// the lowest free port from 10000 up, and drops the rest.
func AssignPorts(current map[string]int, targets []string) map[string]int {
	next := map[string]int{}
	used := map[int]bool{}
	for _, target := range targets {
		if port, ok := current[target]; ok {
			next[target] = port
			used[port] = true
		}
	}
	port := firstListenPort
	for _, target := range targets {
		if _, ok := next[target]; ok {
			continue
		}
		for used[port] {
			port++
		}
		next[target] = port
		used[port] = true
	}
	return next
}

// NextTunnelIP is the lowest address in 100.90.0.0/16 after ServerIP that
// isn't in used.
func NextTunnelIP(used map[netip.Addr]bool) (netip.Addr, error) {
	prefix := netip.MustParsePrefix("100.90.0.0/16")
	for addr := netip.MustParseAddr(ServerIP).Next(); prefix.Contains(addr); addr = addr.Next() {
		if !used[addr] {
			return addr, nil
		}
	}
	return netip.Addr{}, errors.New("no tunnel address left")
}

// ConnectData is the newt/wg/connect payload: where the tunnel's other end is,
// its key, both tunnel addresses and what to forward.
func ConnectData(endpoint, serverKey string, tunnelIP netip.Addr, ports map[string]int) map[string]any {
	return map[string]any{
		"browserGatewayTargets": []any{},
		"endpoint":              endpoint,
		"healthCheckTargets":    []any{},
		"publicKey":             serverKey,
		"remoteExitNodeSubnets": []any{},
		"serverIP":              ServerIP,
		"targets":               map[string][]string{"tcp": TargetStrings(ports), "udp": {}},
		"tunnelIP":              tunnelIP.String(),
	}
}

// SecretMatches tells whether secret hashes to the stored SHA-256 hex digest.
func SecretMatches(secret, hash string) bool {
	sum := sha256.Sum256([]byte(secret))
	return subtle.ConstantTimeCompare([]byte(hex.EncodeToString(sum[:])), []byte(hash)) == 1
}

// IssueToken signs a token naming newtID, valid for a day.
func IssueToken(key []byte, newtID string, now time.Time) string {
	payload := newtID + "." + strconv.FormatInt(now.Add(tokenLifetime).Unix(), 10)
	return payload + "." + sign(key, payload)
}

// VerifyToken returns the newt id a token was issued for.
func VerifyToken(key []byte, token string, now time.Time) (string, error) {
	cut := strings.LastIndex(token, ".")
	if cut < 0 {
		return "", errors.New("malformed token")
	}
	payload, signature := token[:cut], token[cut+1:]
	if !hmac.Equal([]byte(signature), []byte(sign(key, payload))) {
		return "", errors.New("bad token signature")
	}
	dot := strings.LastIndex(payload, ".")
	if dot < 0 {
		return "", errors.New("malformed token")
	}
	expires, err := strconv.ParseInt(payload[dot+1:], 10, 64)
	if err != nil || now.Unix() > expires {
		return "", errors.New("expired token")
	}
	return payload[:dot], nil
}

func sign(key []byte, payload string) string {
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

// NewKeyPair makes a WireGuard key pair, both halves base64 as Newt shows them.
func NewKeyPair() (private, public string, err error) {
	var key [32]byte
	if _, err := rand.Read(key[:]); err != nil {
		return "", "", err
	}
	key[0] &= 248
	key[31] = (key[31] & 127) | 64
	pub, err := curve25519.X25519(key[:], curve25519.Basepoint)
	if err != nil {
		return "", "", err
	}
	return base64.StdEncoding.EncodeToString(key[:]), base64.StdEncoding.EncodeToString(pub), nil
}

// KeyHex turns a base64 WireGuard key into the hex WireGuard's UAPI takes.
func KeyHex(key string) (string, error) {
	raw, err := base64.StdEncoding.DecodeString(key)
	if err != nil || len(raw) != 32 {
		return "", errors.New("not a WireGuard key")
	}
	return hex.EncodeToString(raw), nil
}
