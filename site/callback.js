/* Hands GitHub's login result to the builder tab. A BroadcastChannel is used
 * because window.opener may not survive the trip through github.com. */
"use strict";

const channel = new BroadcastChannel("gh-login");
channel.postMessage(location.search);
channel.close();
history.replaceState(null, "", location.pathname);
window.close();
