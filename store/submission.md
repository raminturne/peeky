# What to enter in Partner Center

The texts for the two listing languages are in `listing/`, the five screenshots in `../docs/`, the app tile (300 x 300) and the 16:9 super hero art in `images/`, the package in `../dist/`.

## Product
Store ID 9NP55F25334F, publisher RaminT. Listing languages: English (United States) and Persian/Farsi (`fa`, the tag Windows itself uses). "Developed by" is Ramin Turne: changing the publisher name of the account would start a new review of the account, and every app would have to be packaged and sent again.

## Pricing and availability
Free. All markets. Public, can be found in the Store. No trial, no sale. Released as soon as it passes certification.

## Properties
- Category: Utilities + tools. Second category: Productivity.
- Does this product access, collect or transmit personal information? **Yes** (it shows notifications and keeps a clipboard history; nothing leaves the computer).
- Privacy policy: entered as text ("Provide privacy policy text"), the words of `../PRIVACY.md`. When that file changes, change the text there too.
- Website: https://github.com/raminturne/peeky
- Support contact: https://github.com/raminturne/peeky/issues
- Declarations: leave out "This product depends on non-Microsoft drivers or NT services" and "accessibility"; it can be installed to other drives; **no** OneDrive backup of its data (the password file only opens on the computer it was made on). No generative AI.
- System requirements, all only recommended: keyboard, mouse, microphone.

## Age rating (IARC)
App type: All Other App Types, and No to every question (3+). No violence, fear, sexual content, bad language, drugs, gambling or crude humour. It has no accounts, no chat of its own and no user content of others, does not share the location and sells nothing. An answer to a notification is handed to the program that sent it.

## Restricted capability: runFullTrust
(at most 500 characters)

Peeky is a classic desktop (Win32) program. Full trust lets it keep a small click-through window above others, use global shortcuts, keep a clipboard history, drag and drop files, record the screen (Windows.Graphics.Capture, Media Foundation), switch the microphone off for all programs, count down to a shutdown and encrypt the password list with DPAPI. It installs no services or drivers, never asks for administrator rights and loads no code from outside its package.

If the others are asked about:
- **userNotificationListener**: notifications are shown on the pill, which is a main feature.
- **globalMediaControl**: shows and controls what is playing.
- **graphicsCaptureWithoutBorder**: the screen recorder, so that no yellow frame is drawn around the screen while the user records it. A recording is only ever started by the user and shows a running time on the pill.
- **microphone**: only for the user's own screen recording, with a switch that is off at first.

## Notes for certification
(on the page "Additional Testing Information", with the four reasons above)

Peeky has no main window. After the start a small black pill with two eyes sits at the top centre of the main screen. No account or sign-in is needed.

1. Move the pointer onto the pill: its menu opens. The gear opens the settings. A right-click shows more.
2. When a window covers the top of the screen, the pill slides away. Rest the pointer at the top edge, in the middle, and it comes back. Starting Peeky again opens its settings.
3. Music: play anything in a music player. The pill shows the cover and the controls.
4. Notifications: any notification of another app also appears on the pill. If Windows asks whether Peeky may see them, answer Yes; after a No, the Alerts section of Peeky's settings has a button that opens the right page of Windows Settings.
5. Screen recorder: the round button in the menu, then the red button. It counts down from three. Stop with the red button. The video is in Videos\Peeky. Windows asks once about recording without the yellow frame, and about the microphone when its switch is turned on. Without them the recorder still works, with the frame and without the voice.
6. Phone: the phone button shows a QR code. Any phone on the same network can open it; nothing is installed on it. The package brings a firewall rule for this; the server runs only while the card is open or the phone is connected, and wants the random key in the code.
7. Quit: the icon beside the clock, then Quit.

Peeky starts with Windows through a startup task that can be switched off in its settings, in the menu of the icon beside the clock, or in Windows. The program contains an updater that is used only by the edition on GitHub. In this package it never runs: the Store brings the updates. All data stays on the computer.
