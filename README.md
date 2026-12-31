# mARScom-HMI

Desk devices for a [mARScom](https://github.com/Alex-Pennington/mARScom) station. There is one module
for each device, and each is installed separately from the station.

## Keychron Q6 Ultra 8K

A Chromium add-on that lights the keys that work on the current mARScom screen.

| mARScom | Keyboard |
|---|---|
| A key works now | green, or amber for an F-key |
| It needs Shift, Ctrl or Alt | that key is lit too |
| Anything else | dark; flashes red if pressed |
| A yes/no question | `Y` red, the other answers green |
| A question that wants a word typed | typing keys white, `Enter` and `Esc` green |
| Typing in a text box | typing keys white; keys that still act keep their color |
| mARScom is not in front | your normal lights |

It only reads the page. It can't press a key, change the page or transmit, and it uses no network.

**Status: works with the test page in this repo, not yet with a station.** It waits for the key tags in
mARScom: [contracts#26](https://github.com/Alex-Pennington/mARScom-contracts/issues/26) and
[web#60](https://github.com/Alex-Pennington/mARScom-web/issues/60).

### You need

- A Q6 Ultra 8K with the US (ANSI) layout. On other layouts the wrong keys light.
- Ubuntu with the Chromium snap.
- The keyboard on its cable, or on its Ultra-Link 8K receiver with firmware 1.06 or later. Update the
  receiver with [Keychron Launcher](https://launcher.keychron.com/).
- The station page at `http://127.0.0.1:4101/`, for example through your SSH tunnel.

### Install

Clone this repo into a normal folder in your home, then:

```sh
./install.sh
```

It adds a **mARScom** launcher and prints the `sudo` commands that let the add-on use the keyboard.
Open mARScom from that launcher: the add-on is only in that window. Chromium may say that it is
managed; that is the file that allows the keyboard. `./install.sh --remove` takes it out.

### Good to know

- The add-on saves nothing to the keyboard. Switching it off and on brings back your normal lights.
- Don't use the keyboard's own light keys (brightness, effect, color) while mARScom is in front: they
  save whatever is showing. If you did, switch to another window so your normal lights come back, then
  press a brightness key once to save them again.
- A key that only answers "pick a message first" is lit, unless mARScom marks it as unavailable.
- If you change the keyboard's lights yourself while mARScom is in front, mARScom's lights come back
  within a few seconds.
- If Chromium closes or crashes before it has put your lights back, some keys keep mARScom's colors.
  They are put back the next time you open mARScom.
- Keys that work but aren't drawn on the screen, such as the arrows in a list, stay dark.

### Work on it

```sh
node --test                                   # needs Node 20 or later, and nothing else
CHROMIUM=/path/to/chrome node dev/browser.js  # the whole add-on in a real Chromium, with a fake keyboard
node dev/standin/server.js                    # the test page on port 4101: Page Down steps through it
```

`keychron-q6/keys.json` is the list of actions and keys. It was made from the key tables of mARScom-web
`3bbe80d`, until contracts#26 publishes the list.

License: GPL-3.0-or-later
