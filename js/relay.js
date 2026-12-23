// This game's own relay, for friends on networks that block phones from connecting directly. Same shape as WebRTC iceServers:
// { urls: ['turn:host:80', 'turns:host:443?transport=tcp'], username: '...', credential: '...' }
// A web page cannot hide these, so only put a relay login here, never an account password or an API secret.
export const OWN = [];
