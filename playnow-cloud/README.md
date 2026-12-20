# PlayNOW — Local Browser Play

PlayNOW is an independent discovery/launcher site. It uses the official Roblox Web Play feature where that feature is available.

## How it works

1. User enters an experience URL, ID, or name.
2. PlayNOW opens the official Roblox experience page or official discovery search.
3. User signs in only at Roblox and selects **Play in browser** if Roblox offers that option.
4. Roblox runs the experience locally in the user's supported browser/device, using that device's CPU/GPU and memory.

PlayNOW does not stream the game from a remote GPU. The user's GPU is used locally by Roblox Web Play, not by a custom Roblox engine embedded in this site.

## Current Roblox Web Play support

Roblox's beta documentation currently lists Google Chrome on Windows, Mac, and Android. Access is gradually rolled out to eligible accounts. iPhone/iPad are not currently supported. The account, region, age restrictions, browser, device and experience must all be eligible. See the official requirements:
https://en.help.roblox.com/hc/en-gb/articles/56268653893524-Play-Roblox-in-Your-Web-Browser-Web-Play-Beta

## Privacy

- PlayNOW does not ask for or collect Roblox passwords, cookies or access tokens.
- Login happens only on Roblox's official site.
- PlayNOW cannot force-enable Web Play for an account or bypass Roblox restrictions.
- The experience opens on Roblox; it is not embedded in the PlayNOW page.

## Build

- `npm run check`
- `npm run build`

The build output is written to `dist/`.
