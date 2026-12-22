package tunnel_test

import (
	"crypto/sha256"
	"encoding/hex"
	"net/netip"
	"slices"
	"testing"
	"time"

	"github.com/zedensix/homerun/internal/tunnel"
)

func TestTokenRoundTrip(t *testing.T) {
	key := []byte("key")
	now := time.Unix(1_000_000, 0)
	token := tunnel.IssueToken(key, "site1", now)
	id, err := tunnel.VerifyToken(key, token, now.Add(time.Hour))
	if err != nil || id != "site1" {
		t.Fatalf("got %q, %v", id, err)
	}
	if _, err := tunnel.VerifyToken([]byte("other"), token, now); err == nil {
		t.Fatal("a token signed with another key was accepted")
	}
	if _, err := tunnel.VerifyToken(key, token, now.Add(25*time.Hour)); err == nil {
		t.Fatal("an expired token was accepted")
	}
	if _, err := tunnel.VerifyToken(key, "site2"+token[5:], now); err == nil {
		t.Fatal("a token naming another site was accepted")
	}
}

func TestSecretMatches(t *testing.T) {
	sum := sha256.Sum256([]byte("s3cret"))
	hash := hex.EncodeToString(sum[:])
	if !tunnel.SecretMatches("s3cret", hash) || tunnel.SecretMatches("nope", hash) {
		t.Fatal("secret check is wrong")
	}
}

func TestAssignPortsKeepsExistingOnes(t *testing.T) {
	first := tunnel.AssignPorts(nil, []string{"10.0.0.1:80", "10.0.0.2:80"})
	if first["10.0.0.1:80"] != 10000 || first["10.0.0.2:80"] != 10001 {
		t.Fatalf("first assignment: %v", first)
	}
	next := tunnel.AssignPorts(first, []string{"10.0.0.3:443", "10.0.0.2:80"})
	if next["10.0.0.2:80"] != 10001 || next["10.0.0.3:443"] != 10000 || len(next) != 2 {
		t.Fatalf("kept ports moved or the freed one wasn't reused: %v", next)
	}
	got := tunnel.TargetStrings(next)
	if !slices.Equal(got, []string{"10000:10.0.0.3:443", "10001:10.0.0.2:80"}) {
		t.Fatalf("target strings: %v", got)
	}
}

func TestNextTunnelIP(t *testing.T) {
	used := map[netip.Addr]bool{netip.MustParseAddr("100.90.0.2"): true}
	addr, err := tunnel.NextTunnelIP(used)
	if err != nil || addr.String() != "100.90.0.3" {
		t.Fatalf("got %v, %v", addr, err)
	}
}

func TestKeyPair(t *testing.T) {
	private, public, err := tunnel.NewKeyPair()
	if err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{private, public} {
		if hexKey, err := tunnel.KeyHex(key); err != nil || len(hexKey) != 64 {
			t.Fatalf("%q: %v", key, err)
		}
	}
	if _, err := tunnel.KeyHex("short"); err == nil {
		t.Fatal("a junk key was accepted")
	}
}
