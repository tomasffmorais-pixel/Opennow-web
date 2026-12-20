# PlayNOW — execution models

## Current model: local Web Play launcher

The first practical version uses the user's own computer or supported Android device. The official Roblox Web Play beta executes the game in Chrome on the user's device, using its local CPU/GPU. PlayNOW is a discovery and launch portal, not a Roblox client and not a cloud game server.

Official requirements and limitations:
https://en.help.roblox.com/hc/en-gb/articles/56268653893524-Play-Roblox-in-Your-Web-Browser-Web-Play-Beta

The beta currently lists Chrome on Windows, Mac and Android. iPhone/iPad are not supported yet. Availability is gradually rolled out and depends on account, location, age rules, device and experience eligibility.

## What PlayNOW does

- Accepts an experience ID, Roblox URL or search name.
- Validates Roblox links and only opens official `roblox.com` destinations.
- Opens the official experience page or Roblox discovery search.
- Explains that the player must choose "Play in browser" on Roblox if available.
- Does not collect credentials or try to embed Roblox's proprietary game engine.

## What PlayNOW does not do

- It does not host or stream Roblox games.
- It cannot use the user's local GPU to render the game inside a custom third-party Roblox player.
- It cannot activate Web Play on accounts where Roblox has not enabled the beta.
- It does not bypass login, age/location rules, anti-cheat, or other Roblox restrictions.

## Optional future cloud mode

A true cloud-gaming mode is a separate future product path. It would require a remote physical GPU server (or supported VM with direct GPU passthrough), an official unmodified Roblox client, a secure streaming gateway, TURN/WebRTC networking, authentication, isolation, monitoring and security review. A normal static site or Render web service does not provide a gaming GPU.

The existing `playnow-cloud-api` remains a dormant control-plane prototype. It is not required for local Web Play and must not be interpreted as a working cloud gaming system. Its session endpoint deliberately refuses requests while no GPU worker/gateway exists.

## Safety and privacy

No Roblox account password, cookie, session token or OAuth credential is handled by PlayNOW. All sign-in and game execution remain on Roblox's official site/client.
