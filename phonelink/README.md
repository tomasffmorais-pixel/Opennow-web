# PhoneLink Bridge

PhoneLink is a custom long-distance input bridge for an Android phone.

## What it is

- A browser controller on the PC (WASD + mouse).
- A small ESP32-S3 board near the Android phone.
- The ESP32-S3 behaves as a Bluetooth LE gamepad, so Android sees a normal controller.
- A secure WebSocket relay carries only low-bandwidth input events over the Internet.
- Video is shared separately through Android's built-in screen sharing or an existing meeting app.

The PC and bridge can use different Wi-Fi networks. The bridge only needs Internet access. The phone pairs to the ESP32-S3 once in Android Bluetooth settings.

## Important limits

- This is a prototype. No ESP32-S3 board is included or provisioned by this repository.
- The browser site alone cannot inject input into Android. The physical BLE bridge is essential.
- Roblox games vary in gamepad support. WASD-to-left-stick is broadly useful, but mouse-to-right-stick depends on the specific experience and its controller support.
- Video is not sent by PhoneLink. Share the phone screen separately (for example, through a meeting already available on the phone).
- The free relay host can sleep when idle and is not a guaranteed low-latency gaming service.
- Do not use the setup hotspot on a public network. Pair codes are one-time and expire after two hours.
- The bridge has no account password, Roblox login access, or screen recording capability.

## Setup

1. Open the PhoneLink page on the PC and choose Criar ligação.
2. Keep the 8-character pairing code visible.
3. Power an ESP32-S3 DevKit board near the Redmi 13C.
4. On first boot, connect the phone to Wi-Fi network PhoneLink-Setup (password linksetup). If the captive portal does not open, visit http://192.168.4.1 in the phone browser.
5. Enter the local Wi-Fi name/password and the one-time pairing code in the setup page.
6. On the Redmi, open Bluetooth settings and pair PhoneLink Bridge.
7. On the PC, wait for the Bridge status to show online, then activate the controls.
8. For video, start screen sharing on the phone and join the same session on the PC.

Hold the ESP32-S3 BOOT button while powering it on to reopen Wi-Fi/pairing setup. A new pairing code must be created on the PhoneLink page.

## Firmware

Firmware source is in firmware/src/main.cpp. It uses:
- ESP32-S3 Wi-Fi
- BLE Gamepad HID
- WiFiManager captive setup portal
- HTTPS pairing and WSS relay with certificate validation

A GitHub Actions workflow compiles a firmware binary artifact when firmware files change on the phonelink-bridge branch.

## Build and deployment

The web relay and dashboard run as one Node.js web service:
- Build command: npm install
- Start command: npm start
- Health check: /healthz

Session state is in memory. Restarting the relay invalidates active sessions and requires a new pairing.
