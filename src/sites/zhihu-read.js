(function () {
  "use strict";

  const api = "https://www.zhihu.com/api/v4/";
  const counts = "default_notifications_count,follow_notifications_count,vote_thank_notifications_count,messages_count,available_message_types";
  let enabled = false;
  let timer;
  let controller;

  async function request(path, signal, method = "GET") {
    const options = { method, signal, credentials: "include", redirect: "error", cache: "no-store" };
    if (method !== "GET") {
      options.headers = { "Content-Type": "application/json" };
      const token = document.cookie.match(/(?:^|;\s*)_xsrf=([^;]+)/);
      if (token) options.headers["x-xsrftoken"] = decodeURIComponent(token[1]);
    }
    const response = await fetch(api + path, options);
    if (!response.ok) throw new Error(`Zhihu returned ${response.status}`);
    if (method === "GET") return response.json();
  }

  async function readMessages(account, signal) {
    let remaining = account.messages_count;
    for (const type of account.available_message_types) {
      if (type !== "common" && type !== "stranger") continue;
      const inbox = type === "common" ? "inbox" : "stranger_inbox";
      let path = inbox;
      while (remaining > 0) {
        const { data, paging } = await request(path, signal);
        for (const { participant, unread_count } of data) {
          if (!(unread_count > 0)) continue;
          // Zhihu's batch endpoint can return 204 without clearing system messages.
          await request("messages/read/" + encodeURIComponent(participant.id), signal, "PUT");
          remaining -= unread_count;
        }
        if (paging.is_end || !data.length || remaining <= 0) break;
        const next = inbox + new URL(paging.next).search;
        if (next === path) break;
        path = next;
      }
    }
    return remaining <= 0;
  }

  async function readNotifications(groups, signal) {
    for (const group of groups) {
      await request("notifications/v2/" + group + "/actions/readall", signal, "POST");
    }
    return true;
  }

  async function check(signal) {
    const account = await request("me?include=" + counts, signal);
    if (signal.aborted) return;
    const groups = ["default", "follow", "vote_thank"].filter(group =>
      account[group + "_notifications_count"] > 0
    );
    const tasks = [];
    // Zhihu caches the header counts separately from the server's read state.
    if (groups.length) tasks.push(mark("通知", readNotifications(groups, signal)));
    if (account.messages_count > 0) tasks.push(mark("私信", readMessages(account, signal)));
    await Promise.all(tasks);

    async function mark(label, action) {
      const button = document.querySelector(`header button[aria-label$="条${label}"]`);
      const count = button?.ariaLabel;
      button?.removeAttribute("data-rosewash-read");
      try {
        const complete = await action;
        if (!complete || signal.aborted) return;
        const current = document.querySelector(`header button[aria-label$="条${label}"]`);
        if (current && (!button || current.ariaLabel === count)) {
          current.setAttribute("data-rosewash-read", "");
        }
      } catch (error) {
        if (!signal.aborted) console.warn("Rosewash auto-read", error);
      }
    }
  }

  function sync() {
    clearTimeout(timer);
    if (!enabled || document.hidden || !chrome.runtime?.id) {
      controller?.abort();
      controller = null;
      return;
    }
    if (controller) return;
    controller = new AbortController();
    const { signal } = controller;
    check(signal).catch(error => {
      if (!signal.aborted) console.warn("Rosewash auto-read", error);
    }).finally(() => {
      if (signal.aborted) return;
      controller = null;
      timer = setTimeout(sync, 60000);
    });
  }

  globalThis.RosewashZhihuRead = {
    setEnabled(value) {
      if (enabled === value) return;
      enabled = value;
      if (enabled) document.addEventListener("visibilitychange", sync);
      else {
        document.removeEventListener("visibilitychange", sync);
        for (const button of document.querySelectorAll("button[data-rosewash-read]")) {
          button.removeAttribute("data-rosewash-read");
        }
      }
      sync();
    }
  };
})();
