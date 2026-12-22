package tunnel

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/http/httputil"
	"net/netip"
	"net/url"
	"os"
	"os/signal"
	"slices"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/gorilla/websocket"
	"golang.org/x/sync/errgroup"
	"golang.zx2c4.com/wireguard/conn"
	"golang.zx2c4.com/wireguard/device"
	"golang.zx2c4.com/wireguard/tun/netstack"
)

// The container's ports: Newt's control plane (routed by Traefik), the app's
// admin API and the reverse proxy (both on the shared network only), and
// WireGuard (published on the host).
const (
	ControlPort   = 8080
	AdminPort     = 8081
	ProxyPort     = 8082
	WireGuardPort = 51830
)

const (
	wireguardMTU = 1280
	dialTimeout  = 10 * time.Second
	writeTimeout = 10 * time.Second
	readTimeout  = 2 * time.Minute
)

type session struct {
	conn *websocket.Conn
	mu   sync.Mutex
}

func (s *session) send(message Message) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	_ = s.conn.SetWriteDeadline(time.Now().Add(writeTimeout))
	return s.conn.WriteJSON(message)
}

type siteState struct {
	Site
	peerKey   string
	ports     map[string]int
	transport *http.Transport
	tunnelIP  netip.Addr
}

// Server holds the WireGuard device, the sites the app allows and the Newts connected.
type Server struct {
	adminToken string
	dev        *device.Device
	net        *netstack.Net
	serverKey  string
	tokenKey   []byte

	mu       sync.Mutex
	endpoint string
	sessions map[string]*session
	sites    map[string]*siteState
}

var upgrader = websocket.Upgrader{CheckOrigin: func(*http.Request) bool { return true }}

// Run starts the tunnel server and blocks until SIGINT or SIGTERM.
func Run() error {
	adminToken := os.Getenv("HOMERUN_TUNNEL_TOKEN")
	if adminToken == "" {
		return errors.New("HOMERUN_TUNNEL_TOKEN isn't set")
	}
	private, public, err := NewKeyPair()
	if err != nil {
		return err
	}
	privateHex, _ := KeyHex(private)
	tunDev, tnet, err := netstack.CreateNetTUN([]netip.Addr{netip.MustParseAddr(ServerIP)}, nil, wireguardMTU)
	if err != nil {
		return fmt.Errorf("tunnel device: %w", err)
	}
	dev := device.NewDevice(tunDev, conn.NewDefaultBind(), device.NewLogger(device.LogLevelError, "[tunnel] wireguard: "))
	if err := dev.IpcSet(fmt.Sprintf("private_key=%s\nlisten_port=%d\n", privateHex, WireGuardPort)); err != nil {
		return fmt.Errorf("wireguard config: %w", err)
	}
	if err := dev.Up(); err != nil {
		return fmt.Errorf("wireguard up: %w", err)
	}
	defer dev.Close()
	tokenKey := make([]byte, 32)
	if _, err := rand.Read(tokenKey); err != nil {
		return err
	}
	server := &Server{
		adminToken: adminToken,
		dev:        dev,
		net:        tnet,
		serverKey:  public,
		sessions:   map[string]*session{},
		sites:      map[string]*siteState{},
		tokenKey:   tokenKey,
	}
	control := http.NewServeMux()
	control.HandleFunc("POST /api/v1/auth/newt/get-token", server.getToken)
	control.HandleFunc("GET /api/v1/ws", server.websocket)
	admin := http.NewServeMux()
	admin.HandleFunc("PUT /v1/sites", server.putSites)
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	group, ctx := errgroup.WithContext(ctx)
	for port, handler := range map[int]http.Handler{ControlPort: control, AdminPort: admin, ProxyPort: http.HandlerFunc(server.proxy)} {
		httpServer := &http.Server{Addr: fmt.Sprintf(":%d", port), Handler: handler, ReadHeaderTimeout: 10 * time.Second}
		group.Go(func() error {
			if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
				return err
			}
			return nil
		})
		group.Go(func() error {
			<-ctx.Done()
			return httpServer.Close()
		})
	}
	log.Printf("[tunnel] WireGuard on udp/%d, Newt control on %d", WireGuardPort, ControlPort)
	return group.Wait()
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func (s *Server) getToken(w http.ResponseWriter, r *http.Request) {
	var body struct {
		NewtID string `json:"newtId"`
		Secret string `json:"secret"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"message": "bad request", "success": false})
		return
	}
	s.mu.Lock()
	site, ok := s.sites[body.NewtID]
	s.mu.Unlock()
	if !ok || !SecretMatches(body.Secret, site.SecretHash) {
		writeJSON(w, http.StatusUnauthorized, map[string]any{"message": "invalid newt credentials", "success": false})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"data":    map[string]string{"serverVersion": "", "token": IssueToken(s.tokenKey, body.NewtID, time.Now())},
		"success": true,
	})
}

func (s *Server) websocket(w http.ResponseWriter, r *http.Request) {
	newtID, err := VerifyToken(s.tokenKey, r.URL.Query().Get("token"), time.Now())
	if err != nil {
		http.Error(w, err.Error(), http.StatusUnauthorized)
		return
	}
	ws, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	current := &session{conn: ws}
	s.mu.Lock()
	if previous := s.sessions[newtID]; previous != nil {
		_ = previous.conn.Close()
	}
	s.sessions[newtID] = current
	s.mu.Unlock()
	log.Printf("[tunnel] %s connected", newtID)
	defer func() {
		_ = ws.Close()
		s.mu.Lock()
		if s.sessions[newtID] == current {
			delete(s.sessions, newtID)
		}
		s.mu.Unlock()
		log.Printf("[tunnel] %s disconnected", newtID)
	}()
	ws.SetReadLimit(1 << 20)
	for {
		_ = ws.SetReadDeadline(time.Now().Add(readTimeout))
		kind, payload, err := ws.ReadMessage()
		if err != nil {
			return
		}
		if kind != websocket.TextMessage {
			continue
		}
		var message struct {
			Type string `json:"type"`
			Data struct {
				PublicKey string `json:"publicKey"`
			} `json:"data"`
		}
		if json.Unmarshal(payload, &message) != nil || message.Type != "newt/wg/register" {
			continue
		}
		if err := s.register(newtID, current, message.Data.PublicKey); err != nil {
			log.Printf("[tunnel] %s: %v", newtID, err)
			_ = current.send(Message{Type: "newt/error", Data: map[string]string{"error": err.Error()}})
		}
	}
}

func (s *Server) register(newtID string, current *session, publicKey string) error {
	keyHex, err := KeyHex(publicKey)
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	site, ok := s.sites[newtID]
	if !ok {
		return errors.New("this site was removed")
	}
	if s.endpoint == "" {
		return errors.New("Homerun doesn't know its public address yet")
	}
	if site.peerKey != "" && site.peerKey != keyHex {
		_ = s.dev.IpcSet(fmt.Sprintf("public_key=%s\nremove=true\n", site.peerKey))
	}
	if err := s.dev.IpcSet(fmt.Sprintf("public_key=%s\nreplace_allowed_ips=true\nallowed_ip=%s/32\n", keyHex, site.tunnelIP)); err != nil {
		return fmt.Errorf("adding the peer: %w", err)
	}
	site.peerKey = keyHex
	site.transport.CloseIdleConnections()
	log.Printf("[tunnel] %s registered at %s with %d targets", newtID, site.tunnelIP, len(site.ports))
	return current.send(Message{Type: "newt/wg/connect", Data: ConnectData(s.endpoint, s.serverKey, site.tunnelIP, site.ports)})
}

func (s *Server) putSites(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	if subtle.ConstantTimeCompare([]byte(token), []byte(s.adminToken)) != 1 {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	var body struct {
		Endpoint string `json:"endpoint"`
		Sites    []Site `json:"sites"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&body); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := s.apply(body.Endpoint, body.Sites); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	s.mu.Lock()
	connected := make([]string, 0, len(s.sessions))
	for id, site := range s.sites {
		if s.sessions[id] != nil && site.peerKey != "" {
			connected = append(connected, id)
		}
	}
	s.mu.Unlock()
	slices.Sort(connected)
	writeJSON(w, http.StatusOK, map[string]any{"connected": connected})
}

func (s *Server) apply(endpoint string, sites []Site) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	moved := s.endpoint != "" && s.endpoint != endpoint
	s.endpoint = endpoint
	wanted := map[string]bool{}
	for _, site := range sites {
		wanted[site.NewtID] = true
	}
	for id, state := range s.sites {
		if wanted[id] {
			continue
		}
		if state.peerKey != "" {
			_ = s.dev.IpcSet(fmt.Sprintf("public_key=%s\nremove=true\n", state.peerKey))
		}
		state.transport.CloseIdleConnections()
		if sess := s.sessions[id]; sess != nil {
			_ = sess.conn.Close()
		}
		delete(s.sites, id)
	}
	used := map[netip.Addr]bool{}
	for _, state := range s.sites {
		used[state.tunnelIP] = true
	}
	for _, site := range sites {
		state := s.sites[site.NewtID]
		if state == nil {
			addr, err := NextTunnelIP(used)
			if err != nil {
				return err
			}
			used[addr] = true
			state = &siteState{ports: map[string]int{}, tunnelIP: addr}
			state.transport = s.transportFor(site.NewtID)
			s.sites[site.NewtID] = state
		}
		before := state.ports
		state.Site = site
		state.ports = AssignPorts(before, site.Targets)
		if sess := s.sessions[site.NewtID]; sess != nil && !moved {
			sendTargetChanges(sess, before, state.ports)
		}
	}
	if moved {
		for _, sess := range s.sessions {
			_ = sess.conn.Close()
		}
	}
	return nil
}

func sendTargetChanges(sess *session, before, after map[string]int) {
	removed := map[string]int{}
	for target, port := range before {
		if after[target] != port {
			removed[target] = port
		}
	}
	added := map[string]int{}
	for target, port := range after {
		if before[target] != port {
			added[target] = port
		}
	}
	if len(removed) > 0 {
		_ = sess.send(Message{Type: "newt/tcp/remove", Data: map[string]any{"targets": TargetStrings(removed)}})
	}
	if len(added) > 0 {
		_ = sess.send(Message{Type: "newt/tcp/add", Data: map[string]any{"targets": TargetStrings(added)}})
	}
}

func (s *Server) transportFor(newtID string) *http.Transport {
	return &http.Transport{
		DialContext: func(ctx context.Context, _, addr string) (net.Conn, error) {
			s.mu.Lock()
			state := s.sites[newtID]
			var port int
			var tunnelIP netip.Addr
			if state != nil {
				port = state.ports[addr]
				tunnelIP = state.tunnelIP
			}
			s.mu.Unlock()
			if port == 0 {
				return nil, fmt.Errorf("%s isn't a target of this site", addr)
			}
			ctx, cancel := context.WithTimeout(ctx, dialTimeout)
			defer cancel()
			return s.net.DialContextTCPAddrPort(ctx, netip.AddrPortFrom(tunnelIP, uint16(port)))
		},
		ForceAttemptHTTP2:   false,
		IdleConnTimeout:     90 * time.Second,
		MaxIdleConnsPerHost: 16,
	}
}

func (s *Server) proxy(w http.ResponseWriter, r *http.Request) {
	newtID, origin, _ := strings.Cut(r.Header.Get(TargetHeader), " ")
	target, err := url.Parse(origin)
	if err != nil || (target.Scheme != "http" && target.Scheme != "https") {
		http.Error(w, "no tunnel target", http.StatusBadGateway)
		return
	}
	s.mu.Lock()
	state := s.sites[newtID]
	online := state != nil && s.sessions[newtID] != nil && state.peerKey != ""
	s.mu.Unlock()
	if !online {
		http.Error(w, "the site this address is on isn't connected", http.StatusBadGateway)
		return
	}
	proxy := &httputil.ReverseProxy{
		Rewrite: func(out *httputil.ProxyRequest) {
			for _, name := range []string{"X-Forwarded-For", "X-Forwarded-Host", "X-Forwarded-Proto", "X-Real-Ip"} {
				if values := out.In.Header.Values(name); len(values) > 0 {
					out.Out.Header[name] = values
				}
			}
			out.Out.Header.Del(TargetHeader)
			out.SetURL(target)
			out.Out.Host = out.In.Host
		},
		Transport: state.transport,
	}
	proxy.ServeHTTP(w, r)
}
