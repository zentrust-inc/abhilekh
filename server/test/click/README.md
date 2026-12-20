# Click-throughs (SAMPLE data only)

These open the patient app in jsdom (a page model in Node: scripts run and buttons are clicked, but there is no layout
or picture, so sizes on a phone are not checked here) against the real server started with SAMPLE data, and print PASS
or FAIL for each step. They are not part of `npm test`, because they need jsdom, which the server does not use.

    cd server && npm i --no-save jsdom@26
    node test/click/home-and-share.mjs en
    node test/click/home-and-share.mjs ne
    node test/click/switch-person.mjs
