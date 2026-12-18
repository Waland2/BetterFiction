// Use the shared checkbox handler
setupCheckboxes();
setupSelects();

document.getElementById('det-setting').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('tabs/options/options.html') });
});

document.getElementById('ext-version').innerText += chrome.runtime.getManifest().version;

// ---------- quick actions ----------
const openPage = (path) => {
    chrome.tabs.create({ url: chrome.runtime.getURL(path) });
    window.close();
};
document.getElementById('open-bookmarks').addEventListener('click', () => openPage('tabs/bookmarks/bookmarks.html'));

// Pages the two FanFiction.net sites keep at different addresses: [desktop, mobile]
// (the same list as content-script.js and mobile.js)
const SITE_PAGES = [
    ['/account/settings.php', '/m/acct.php'],
    ['/favorites/story.php', '/m/f_story.php'],
    ['/favorites/author.php', '/m/f_author.php'],
    ['/alert/story.php', '/m/a_story.php'],
    ['/alert/author.php', '/m/a_author.php'],
    ['/pm2/inbox.php', '/m/pm2/inbox.php'],
    ['/login.php', '/m/login.php'],
];
// Any other desktop page in these sections opens the section's main page on the mobile site
const MOBILE_SECTIONS = [['/account/', '/m/acct.php'], ['/favorites/', '/m/f_story.php'], ['/alert/', '/m/a_story.php'], ['/pm2/', '/m/pm2/inbox.php']];

/**
 * The same page on the other FanFiction.net site. Stories, lists and profiles keep their address.
 * @param {URL} url - A www. or m.fanfiction.net address.
 * @returns {string}
 */
const otherSiteUrl = (url) => {
    const toMobile = url.hostname === 'www.fanfiction.net';
    const host = toMobile ? 'https://m.fanfiction.net' : 'https://www.fanfiction.net';
    const page = SITE_PAGES.find(([desktop, mobile]) => (toMobile ? desktop : mobile) === url.pathname);
    if (page) return host + (toMobile ? page[1] : page[0]);
    if (toMobile) {
        const section = MOBILE_SECTIONS.find(([start]) => url.pathname.startsWith(start));
        if (section) return host + section[1];
    } else if (url.pathname.startsWith('/m/')) {
        return `${host}/`;
    }
    return host + url.pathname + url.search + url.hash;
};

Promise.all([
    chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []),
    chrome.storage.sync.get(['settings', 'profileUrl']).catch(() => ({})),
]).then(([[tab], { settings = {}, profileUrl = '' }]) => {
    let url = null;
    try { url = tab?.url ? new URL(tab.url) : null; } catch (error) { /* not a web page */ }
    const onFanFiction = ['www.fanfiction.net', 'm.fanfiction.net'].includes(url?.hostname);

    // Switch the tab you're on between the desktop and mobile sites
    if (onFanFiction) {
        const button = document.getElementById('switch-site');
        button.textContent = url.hostname === 'www.fanfiction.net' ? 'Switch to mobile site' : 'Switch to desktop site';
        button.hidden = false;
        button.addEventListener('click', () => {
            chrome.tabs.update(tab.id, { url: otherSiteUrl(url) });
            window.close();
        });
    }

    // My profile, when the Profile link is on and your address is saved; on FanFiction.net it stays on the site you use
    if (settings.profileLink && /^https:\/\/www\.fanfiction\.net\/u\/\d+/.test(profileUrl)) {
        const button = document.getElementById('open-profile');
        button.hidden = false;
        button.addEventListener('click', () => {
            if (onFanFiction) chrome.tabs.update(tab.id, { url: profileUrl.replace('www.fanfiction.net', url.hostname) });
            else chrome.tabs.create({ url: profileUrl });
            window.close();
        });
    }
});
