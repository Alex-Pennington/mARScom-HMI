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
| A yes/no question | `Y` red, the other keys that work green |
| A question that wants a word typed | typing keys white, `Enter` and `Esc` green |
| Typing in a text box | typing keys white; other keys that work keep their color |
| mARScom is not in front, or lists no keys | your normal lights |

It only reads the page. It can't press a key, change the page or transmit, and it uses no network.
The page tells it which keys work. The add-on has no key list of its own.

**Status: works with the test page in this repo, not yet with a station.** It waits for the page's key
list, [web#60](https://github.com/Alex-Pennington/mARScom-web/issues/60). That is approved, but it is
not in a mARScom release yet.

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
- A lit key can still be refused. mARScom then shows you the reason.
- Under a yes/no question, any other plain key than `Y` answers No, also a dark one. Modifier keys,
  `Tab` and keys with `Ctrl` or `Alt` do not.
- A key that only one field handles, such as `Enter` in a filter box, stays dark although it works.
- If you change the keyboard's lights yourself while mARScom is in front, mARScom's lights come back
  within a few seconds.
- If Chromium closes or crashes before it has put your lights back, some keys keep mARScom's colors.
  They are put back the next time you open mARScom.

### Work on it

```sh
node --test                                   # needs Node 20 or later, and nothing else
CHROMIUM=/path/to/chrome node dev/browser.js  # the whole add-on in a real Chromium, with a fake keyboard
node dev/standin/server.js                    # the test page on port 4101: Page Down steps through it
```

License: GPL-3.0-or-later
