import { createClient } from "@supabase/supabase-js";
import { importBase44Data, parseBase44Archive } from "./base44-import.mjs";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const BADGE_LABELS = {
  founder: "Founder",
  verified: "Verified",
  supporter: "Supporter",
  moderator: "Moderator",
};

const el = {
  startup: $("#startup"),
  authView: $("#auth-view"),
  appView: $("#app-view"),
  authForm: $("#auth-form"),
  authTitle: $("#auth-title"),
  authSubtitle: $("#auth-subtitle"),
  authNotice: $("#auth-notice"),
  configError: $("#config-error"),
  authSubmit: $("#auth-submit"),
  authSwitch: $("#auth-switch"),
  authFootnote: $("#auth-footnote"),
  authDivider: $("#auth-divider"),
  authTabs: $(".auth-tabs"),
  loginTab: $("#login-tab"),
  signupTab: $("#signup-tab"),
  displayName: $("#display-name"),
  nameField: $("#name-field"),
  username: $("#username"),
  usernameField: $("#username-field"),
  email: $("#email"),
  emailField: $("#email").closest(".field"),
  password: $("#password"),
  passwordField: $("#password-field"),
  passwordLabel: $("#password-label"),
  confirmPassword: $("#confirm-password"),
  confirmField: $("#confirm-field"),
  forgotPassword: $("#forgot-password"),
  googleAuth: $("#google-auth"),
  backToLogin: $("#back-to-login"),
  serverList: $("#server-list"),
  railFriendsButton: $("#friends-rail-button"),
  serverSection: $("#server-section"),
  workspaceName: $("#workspace-name"),
  workspaceSubtitle: $("#workspace-subtitle"),
  workspaceAvatar: $("#workspace-avatar"),
  channelList: $("#channel-list"),
  channelEmpty: $("#channel-empty"),
  dmList: $("#dm-list"),
  dmEmpty: $("#dm-empty"),
  friendsButton: $("#friends-button"),
  joinInviteButton: $("#join-invite"),
  channelSearch: $("#channel-search"),
  exploreButton: $("#explore-button"),
  exploreView: $("#explore-view"),
  exploreList: $("#explore-network-list"),
  exploreSearch: $("#explore-search"),
  exploreFeedback: $("#explore-feedback"),
  emptyExploreButton: $("#empty-explore-networks"),
  dashboardView: $("#dashboard-view"),
  dashboardGreeting: $("#dashboard-greeting"),
  dashboardName: $("#dashboard-name"),
  dashboardNetworkCount: $("#dashboard-network-count"),
  dashboardChannelCount: $("#dashboard-channel-count"),
  dashboardActivity: $("#dashboard-activity"),
  dashboardFeedback: $("#dashboard-feedback"),
  dashboardNetworkList: $("#dashboard-network-list"),
  dashboardCreateButton: $("#dashboard-create-server"),
  dashboardUserAvatar: $("#dashboard-user-avatar"),
  dashboardUserName: $("#dashboard-user-name"),
  dashboardUserEmail: $("#dashboard-user-email"),
  dashboardSignOut: $("#dashboard-sign-out"),
  ownerButton: $("#owner-button"),
  base44ImportButton: $("#import-base44"),
  base44ImportDialog: $("#base44-import-dialog"),
  base44ImportForm: $("#base44-import-form"),
  base44ImportFile: $("#base44-import-file"),
  base44ImportMessage: $("#base44-import-message"),
  base44ImportSubmit: $("#base44-import-submit"),
  ownerView: $("#owner-view"),
  ownerMessage: $("#owner-message"),
  ownerRefresh: $("#owner-refresh"),
  ownerUserSearch: $("#owner-user-search"),
  ownerUserCount: $("#owner-user-count"),
  ownerUserList: $("#owner-user-list"),
  ownerLoadMore: $("#owner-load-more"),
  ownerServerList: $("#owner-server-list"),
  userAvatar: $("#user-avatar"),
  userName: $("#user-name"),
  userEmail: $("#user-email"),
  signOut: $("#sign-out"),
  chatView: $("#chat-view"),
  friendsView: $("#friends-view"),
  serverEmpty: $("#server-empty"),
  headingSymbol: $("#heading-symbol"),
  channelTitle: $("#channel-title"),
  channelSubtitle: $("#channel-subtitle"),
  headerTools: $("#header-tools"),
  onlineCount: $("#online-count"),
  connectionDot: $("#connection-dot"),
  searchContainer: $("#search-container"),
  messageSearch: $("#message-search"),
  startCall: $("#start-call"),
  connectionBanner: $("#connection-banner"),
  messageScroll: $("#message-scroll"),
  channelWelcome: $("#channel-welcome"),
  welcomeTitle: $("#welcome-title"),
  messageList: $("#message-list"),
  messageEmpty: $("#message-empty"),
  messageForm: $("#message-form"),
  messageInput: $("#message-input"),
  sendMessage: $("#send-message"),
  characterCount: $("#character-count"),
  friendList: $("#friend-list"),
  pendingList: $("#pending-list"),
  pendingCount: $("#pending-count"),
  addFriendForm: $("#add-friend-form"),
  friendUsername: $("#friend-username"),
  friendFeedback: $("#friend-feedback"),
  channelDialog: $("#channel-dialog"),
  channelForm: $("#channel-form"),
  channelName: $("#channel-name"),
  channelCategory: $("#channel-category"),
  channelKind: $("#channel-kind"),
  channelError: $("#channel-error"),
  serverDialog: $("#server-dialog"),
  serverForm: $("#server-form"),
  serverName: $("#server-name"),
  serverDescription: $("#server-description"),
  serverCategory: $("#server-category"),
  serverVisibility: $("#server-visibility"),
  serverError: $("#server-error"),
  joinDialog: $("#join-dialog"),
  joinForm: $("#join-form"),
  inviteCode: $("#invite-code"),
  joinError: $("#join-error"),
  inviteDialog: $("#invite-dialog"),
  inviteLink: $("#server-invite-link"),
  inviteError: $("#invite-error"),
  groupDialog: $("#group-dialog"),
  groupForm: $("#group-form"),
  groupName: $("#group-name"),
  groupFriendPicker: $("#group-friend-picker"),
  groupError: $("#group-error"),
  editDialog: $("#edit-dialog"),
  editForm: $("#edit-form"),
  editMessage: $("#edit-message"),
  editError: $("#edit-error"),
  toast: $("#toast"),
  mobileMenu: $("#mobile-menu"),
  sidebar: $("#sidebar"),
  sidebarBackdrop: $("#sidebar-backdrop"),
  callDialog: $("#call-dialog"),
  callTitle: $("#call-title"),
  callGrid: $("#call-grid"),
  audioMounts: $("#audio-mounts"),
  callError: $("#call-error"),
  callQuality: $("#call-quality"),
  toggleMic: $("#toggle-mic"),
  toggleCamera: $("#toggle-camera"),
  shareScreen: $("#share-screen"),
  leaveCall: $("#leave-call"),
};

let supabase;
let session = null;
let activeUserId = null;
let authMode = "login";
let activeView = "friends";
let servers = [];
let publicServers = [];
let dashboardMemberCounts = new Map();
let dashboardChannelCount = 0;
let currentServer = null;
let channels = [];
let currentChannel = null;
let conversations = [];
let currentConversation = null;
let conversationProfiles = new Map();
let friendships = [];
let profiles = new Map();
let userBadges = new Map();
let onlineUsers = new Set();
let activeFriendTab = "online";
let ownerAccess = false;
let ownerReady = false;
let ownerUsers = [];
let ownerPage = 0;
let ownerHasMore = false;
let ownerLoading = false;
let messages = [];
let messageSubscription = null;
let workspaceSubscription = null;
let presenceSubscription = null;
let livekitRoom = null;
let callAttempt = 0;
let callStarting = false;
let RoomEvent;
let Track;
let editingMessageId = null;
let toastTimer = 0;
let messageLoadGeneration = 0;

function initials(value) {
  return (value || "H")
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "H";
}

function displayName(user) {
  return user?.user_metadata?.name
    || user?.user_metadata?.display_name
    || user?.user_metadata?.full_name
    || user?.email?.split("@")[0]
    || "Member";
}

function showToast(message, kind = "") {
  el.toast.textContent = message;
  el.toast.classList.toggle("is-error", kind === "error");
  el.toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.toast.classList.remove("is-visible"), 3600);
}

function setNotice(message, kind = "success") {
  el.authNotice.textContent = message;
  el.authNotice.classList.toggle("notice-error", kind === "error");
  el.authNotice.hidden = !message;
}

function setDialogError(node, message) {
  node.textContent = message;
  node.hidden = !message;
}

function setBanner(message) {
  el.connectionBanner.textContent = message;
  el.connectionBanner.hidden = !message;
}

function friendlyError(error) {
  if (!error) return "Something went wrong. Please try again.";
  if (error.code === "23505") return "That name is already taken.";
  if (error.code === "23503") return "That item no longer exists. Refresh and try again.";
  if (error.code === "42501" || error.code === "PGRST301") return "You don't have permission to do that.";
  return error.message || "Something went wrong. Please try again.";
}

async function loadUserBadges(userIds) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  for (const id of ids) userBadges.set(id, []);
  const { data, error } = await supabase
    .from("huddle_user_badges")
    .select("user_id, badge")
    .in("user_id", ids);
  if (error) {
    console.error("Could not load Huddle badges:", error.message);
    return;
  }
  for (const row of data || []) {
    const badges = userBadges.get(row.user_id) || [];
    badges.push(row.badge);
    userBadges.set(row.user_id, badges);
  }
}

function appendUserBadges(container, userId) {
  for (const badge of userBadges.get(userId) || []) {
    const pill = document.createElement("span");
    pill.className = "user-badge";
    pill.textContent = BADGE_LABELS[badge] || badge;
    container.append(pill);
  }
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  if (label) {
    if (busy) {
      button.dataset.originalLabel = button.textContent;
      button.textContent = label;
    } else if (button.dataset.originalLabel) {
      button.textContent = button.dataset.originalLabel;
      delete button.dataset.originalLabel;
    }
  }
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";
  const forgot = mode === "forgot";
  const updatingPassword = mode === "updatePassword";
  const isRecovery = forgot || updatingPassword;
  el.authView.hidden = false;
  el.appView.hidden = true;
  el.loginTab.classList.toggle("is-active", mode === "login");
  el.signupTab.classList.toggle("is-active", signup);
  el.loginTab.setAttribute("aria-selected", String(mode === "login"));
  el.signupTab.setAttribute("aria-selected", String(signup));
  el.authTabs.hidden = isRecovery;
  el.nameField.hidden = !signup;
  el.usernameField.hidden = !signup;
  el.confirmField.hidden = !(signup || updatingPassword);
  el.emailField.hidden = updatingPassword;
  el.passwordField.hidden = forgot;
  el.forgotPassword.hidden = signup || isRecovery;
  el.authDivider.hidden = isRecovery;
  el.googleAuth.hidden = isRecovery;
  el.authFootnote.hidden = isRecovery;
  el.backToLogin.hidden = !isRecovery;
  el.passwordLabel.textContent = updatingPassword ? "New password" : "Password";
  el.password.autocomplete = signup || updatingPassword ? "new-password" : "current-password";
  el.authTitle.textContent = signup ? "Join your people"
    : forgot ? "Reset your password"
      : updatingPassword ? "Choose a new password"
        : "Welcome back";
  el.authSubtitle.textContent = signup ? "Create an account and find your Lightning."
    : forgot ? "We’ll email you a secure link to reset your password."
      : updatingPassword ? "Pick a new password for your account."
        : "Sign in to pick up the conversation.";
  el.authSubmit.textContent = signup ? "Create account"
    : forgot ? "Send reset link"
      : updatingPassword ? "Update password"
        : "Sign in";
  el.authSwitch.textContent = signup ? "Sign in instead" : "Create an account";
  el.authFootnote.firstChild.textContent = signup ? "Already have an account? " : "New to Lightning? ";
  setNotice("");
}

function setHeader(title, subtitle, symbol = "#") {
  el.headingSymbol.textContent = symbol;
  el.channelTitle.textContent = title;
  el.channelSubtitle.textContent = subtitle;
}

function setWorkspaceMode(mode) {
  el.appView.classList.toggle("is-dashboard-mode", mode === "dashboard");
  el.appView.classList.toggle("is-server-mode", mode === "channel");
}

function setConnection(text, connected = false) {
  el.onlineCount.textContent = text;
  el.connectionDot.classList.toggle("is-offline", !connected);
}

function setProfile(user) {
  const name = displayName(user);
  el.userName.textContent = name;
  el.userEmail.textContent = user.email || "";
  el.userAvatar.textContent = initials(name);
  el.dashboardUserName.textContent = name;
  el.dashboardUserEmail.textContent = user.email || "";
  el.dashboardUserAvatar.textContent = initials(name);
}

function closeSidebar() {
  el.sidebar.classList.remove("is-open");
  el.sidebarBackdrop.classList.remove("is-visible");
}

function toggleSidebar() {
  const open = !el.sidebar.classList.contains("is-open");
  el.sidebar.classList.toggle("is-open", open);
  el.sidebarBackdrop.classList.toggle("is-visible", open);
}

async function removeSubscription(subscription) {
  if (!subscription || !supabase) return;
  const status = await supabase.removeChannel(subscription);
  if (status !== "ok") console.error("Could not close a realtime subscription:", status);
}

async function handleSession(nextSession) {
  session = nextSession;
  const nextUserId = nextSession?.user?.id || null;
  if (nextUserId === activeUserId) return;
  activeUserId = nextUserId;
  await removeSubscription(messageSubscription);
  await removeSubscription(workspaceSubscription);
  await removeSubscription(presenceSubscription);
  messageSubscription = null;
  workspaceSubscription = null;
  presenceSubscription = null;
  currentChannel = null;
  currentConversation = null;
  currentServer = null;
  channels = [];
  messages = [];
  if (!nextSession) {
    ownerAccess = false;
    ownerReady = false;
    ownerUsers = [];
    ownerPage = 0;
    ownerHasMore = false;
    userBadges = new Map();
    el.ownerButton.hidden = true;
    el.ownerButton.classList.remove("is-selected");
    el.ownerView.hidden = true;
    await leaveCall();
    el.appView.hidden = true;
    el.authView.hidden = false;
    setAuthMode("login");
    return;
  }
  setProfile(nextSession.user);
  el.startup.hidden = true;
  el.authView.hidden = true;
  el.appView.hidden = false;
  activeView = "dashboard";
  setWorkspaceMode("dashboard");
  setConnection("Connecting");
  try {
    await refreshOwnerAccess();
    await Promise.all([loadServers(), loadConversations(), loadFriendships()]);
    subscribeToWorkspace();
    subscribeToPresence();
    const joinedFromInvite = await handleInviteFromUrl();
    if (!joinedFromInvite) await showDashboard();
  } catch (error) {
    console.error("Could not load Huddle workspace:", error);
    setBanner(`Could not load your workspace: ${friendlyError(error)}`);
  }
}

async function initialize() {
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    const config = await response.json();
    if (!response.ok) throw new Error(config.error || "Lightning is not configured yet.");
    if (!config.supabaseUrl || !config.supabaseAnonKey) throw new Error("Supabase configuration is missing.");
    supabase = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
      realtime: { params: { eventsPerSecond: 10 } },
    });
    supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") setAuthMode("updatePassword");
      queueMicrotask(() => handleSession(nextSession));
    });
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (window.location.hash.includes("type=recovery")) setAuthMode("updatePassword");
    await handleSession(data.session);
    el.startup.hidden = true;
    if (!data.session) {
      el.authView.hidden = false;
      setAuthMode(window.location.hash.includes("type=recovery") ? "updatePassword" : "login");
    }
    if ("serviceWorker" in navigator && location.protocol === "https:") {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.error("Huddle offline support could not be enabled:", error);
      });
    }
  } catch (error) {
    console.error("Huddle could not initialize:", error);
    el.startup.hidden = true;
    el.authView.hidden = false;
    setAuthMode("login");
    el.configError.hidden = false;
    el.configError.textContent = `Lightning could not connect: ${friendlyError(error)} Add SUPABASE_URL and SUPABASE_ANON_KEY to Vercel, then redeploy.`;
    $$("#auth-form input, #auth-form button, .auth-tabs button, #google-auth, #forgot-password").forEach((control) => {
      control.disabled = true;
    });
  }
}

async function submitAuth(event) {
  event.preventDefault();
  setNotice("");
  const email = el.email.value.trim().toLowerCase();
  const password = el.password.value;
  const name = el.displayName.value.trim();
  const username = el.username?.value.trim().toLowerCase();
  setBusy(el.authSubmit, true, "Please wait…");
  try {
    if (authMode !== "updatePassword" && !email) throw new Error("Enter your email address.");
    if (["login", "signup", "updatePassword"].includes(authMode) && !password) {
      throw new Error("Enter your password.");
    }
    if (["signup", "updatePassword"].includes(authMode) && password.length < 8) {
      throw new Error("Use a password with at least 8 characters.");
    }
    let result;
    if (authMode === "signup") {
      if (!/^[a-z0-9_]{3,24}$/.test(username || "")) {
        throw new Error("Username must be 3–24 characters using lowercase letters, numbers, or underscores.");
      }
      if (password !== el.confirmPassword.value) throw new Error("Your passwords don't match.");
      result = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name: name || username, username } },
      });
      if (!result.error && !result.data.session) {
        setNotice("Check your email to confirm your account, then come back to sign in.");
      }
    } else if (authMode === "login") {
      result = await supabase.auth.signInWithPassword({ email, password });
    } else if (authMode === "forgot") {
      result = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/`,
      });
      if (!result.error) setNotice("If an account exists for that email, a password reset link is on its way.");
    } else {
      if (password !== el.confirmPassword.value) throw new Error("Your passwords don't match.");
      result = await supabase.auth.updateUser({ password });
      if (!result.error) {
        history.replaceState(null, "", window.location.pathname);
        setAuthMode("login");
        setNotice("Your password has been updated. Sign in with your new password.");
      }
    }
    if (result.error) throw result.error;
  } catch (error) {
    setNotice(friendlyError(error), "error");
  } finally {
    setBusy(el.authSubmit, false, "Please wait…");
  }
}

async function startGoogleAuth() {
  setNotice("");
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/` },
  });
  if (error) setNotice(friendlyError(error), "error");
}

async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) showToast(`Could not sign out: ${friendlyError(error)}`, "error");
}

function subscribeToPresence() {
  presenceSubscription = supabase.channel("huddle:presence", {
    config: { private: true, presence: { key: session.user.id } },
  });
  presenceSubscription
    .on("presence", { event: "sync" }, () => {
      onlineUsers = new Set(Object.keys(presenceSubscription.presenceState()));
      if (activeView === "friends") renderFriends();
      if (activeView === "dashboard") {
        el.dashboardActivity.textContent = onlineUsers.size ? "Active" : "Ready";
      }
      setConnection(`${onlineUsers.size} online`, true);
    })
    .subscribe(async (status, error) => {
      if (status === "SUBSCRIBED") {
        const { error: trackError } = await presenceSubscription.track({
          name: displayName(session.user),
          online_at: new Date().toISOString(),
        });
        if (trackError) {
          console.error("Could not publish online presence:", trackError.message);
          setConnection("Presence unavailable");
        }
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error("Presence connection failed:", error?.message || status);
        setConnection("Reconnecting");
      }
    });
}

function subscribeToWorkspace() {
  workspaceSubscription = supabase.channel(`huddle:workspace:${session.user.id}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "huddle_friendships" }, async () => {
      await loadFriendships();
      if (activeView === "friends") renderFriends();
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "huddle_conversation_members", filter: `user_id=eq.${session.user.id}` }, async () => {
      await loadConversations();
    })
    .subscribe((status, error) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error("Workspace updates disconnected:", error?.message || status);
        setBanner("Live updates disconnected. Your messages may be delayed.");
      } else if (status === "SUBSCRIBED") {
        setBanner("");
      }
    });
}

async function loadServers() {
  const { data, error } = await supabase
    .from("huddle_server_members")
    .select("server_id, role, created_at, huddle_servers(id, name, description, category, visibility, invite_code, icon_url, banner_url, is_verified, features)")
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: true });
  if (error) throw error;
  servers = (data || []).map((membership) => ({
    ...membership.huddle_servers,
    role: membership.role,
  })).filter(Boolean);
  renderServers();
}

function renderServers() {
  el.serverList.replaceChildren();
  for (const server of servers) {
    const button = document.createElement("button");
    button.className = `server-button${activeView === "channel" && currentServer?.id === server.id ? " is-active" : ""}`;
    button.type = "button";
    button.title = server.name;
    button.setAttribute("aria-label", server.name);
    const avatar = document.createElement("span");
    avatar.className = "server-avatar";
    avatar.textContent = initials(server.name);
    button.append(avatar);
    button.addEventListener("click", () => selectServer(server));
    el.serverList.append(button);
  }
}

async function selectServer(server) {
  currentServer = server;
  currentConversation = null;
  currentChannel = null;
  activeView = "channel";
  setWorkspaceMode("channel");
  el.ownerView.hidden = true;
  el.ownerButton.classList.remove("is-selected");
  closeSidebar();
  renderServers();
  el.headerTools.hidden = false;
  el.serverSection.hidden = false;
  el.workspaceName.textContent = server.name;
  el.workspaceSubtitle.textContent = server.role === "owner" || server.role === "admin" ? "Your network" : "Network";
  el.workspaceAvatar.textContent = initials(server.name);
  el.channelSearch.value = "";
  el.friendsButton.classList.remove("is-selected");
  el.friendsView.hidden = true;
  el.dashboardView.hidden = true;
  el.exploreView.hidden = true;
  el.exploreButton.classList.remove("is-selected");
  el.chatView.hidden = false;
  el.serverEmpty.hidden = false;
  el.messageScroll.hidden = true;
  el.messageForm.hidden = true;
  $("#invite-members").hidden = false;
  $("#new-channel").hidden = false;
  try {
    const { data, error } = await supabase
      .from("huddle_channels")
      .select("id, server_id, name, kind, channel_type, category, description, sort_order, is_private, created_at")
      .eq("server_id", server.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw error;
    channels = data || [];
    renderChannels();
    el.serverEmpty.hidden = channels.length > 0;
    if (channels.length) await selectChannel(channels[0]);
    else {
      setHeader(server.name, "Create a channel to start your server.", "✳");
      el.startCall.hidden = true;
    }
  } catch (error) {
    setBanner(`Could not load channels: ${friendlyError(error)}`);
    showToast(`Could not open ${server.name}: ${friendlyError(error)}`, "error");
  }
}

function renderChannels() {
  el.channelList.replaceChildren();
  el.channelEmpty.hidden = channels.length > 0;
  const groupedChannels = new Map();
  for (const channel of channels) {
    const category = channel.category || "General";
    const categoryChannels = groupedChannels.get(category) || [];
    categoryChannels.push(channel);
    groupedChannels.set(category, categoryChannels);
  }
  for (const [category, categoryChannels] of groupedChannels) {
    const heading = document.createElement("span");
    heading.className = "channel-category";
    heading.textContent = category;
    heading.dataset.category = category;
    el.channelList.append(heading);
    for (const channel of categoryChannels) {
      const button = document.createElement("button");
      button.className = `channel-item${currentChannel?.id === channel.id ? " is-selected" : ""}`;
      button.type = "button";
      button.dataset.id = channel.id;
      button.dataset.category = category;
      const symbol = document.createElement("span");
      symbol.className = "channel-symbol";
      symbol.textContent = channel.kind === "voice" ? "◖" : "#";
      const name = document.createElement("span");
      name.className = "channel-name";
      name.textContent = channel.name;
      button.append(symbol, name);
      button.addEventListener("click", () => selectChannel(channel));
      el.channelList.append(button);
    }
  }
  filterChannels();
}

function filterChannels() {
  const query = el.channelSearch.value.trim().toLowerCase();
  const visibleByCategory = new Map();
  let visibleCount = 0;
  for (const button of $$(".channel-item", el.channelList)) {
    const visible = button.querySelector(".channel-name").textContent.toLowerCase().includes(query);
    button.hidden = !visible;
    if (visible) {
      visibleCount += 1;
      visibleByCategory.set(button.dataset.category, true);
    }
  }
  for (const heading of $$(".channel-category", el.channelList)) {
    heading.hidden = !visibleByCategory.has(heading.dataset.category);
  }
  if (channels.length && query && !visibleCount) {
    el.channelEmpty.textContent = "No channels match your search.";
    el.channelEmpty.hidden = false;
  } else {
    el.channelEmpty.textContent = "No channels yet. Create one to start.";
    el.channelEmpty.hidden = channels.length > 0;
  }
}

async function selectChannel(channel) {
  currentChannel = channel;
  currentConversation = null;
  activeView = "channel";
  setWorkspaceMode("channel");
  el.ownerView.hidden = true;
  el.ownerButton.classList.remove("is-selected");
  el.headerTools.hidden = false;
  el.serverSection.hidden = false;
  el.workspaceName.textContent = currentServer?.name || "Server";
  el.workspaceSubtitle.textContent = currentServer?.role === "owner" || currentServer?.role === "admin" ? "Your network" : "Network";
  el.workspaceAvatar.textContent = initials(currentServer?.name);
  $("#invite-members").hidden = false;
  renderChannels();
  el.serverEmpty.hidden = true;
  el.messageScroll.hidden = false;
  el.messageForm.hidden = false;
  el.chatView.hidden = false;
  el.friendsView.hidden = true;
  el.dashboardView.hidden = true;
  el.exploreView.hidden = true;
  el.exploreButton.classList.remove("is-selected");
  el.friendsButton.classList.remove("is-selected");
  el.startCall.hidden = channel.kind !== "voice";
  el.searchContainer.hidden = false;
  el.messageSearch.value = "";
  el.messageInput.placeholder = `Message #${channel.name}`;
  el.channelWelcome.querySelector(".welcome-hash").textContent = "#";
  el.welcomeTitle.textContent = `Welcome to #${channel.name}`;
  setHeader(channel.name, `${currentServer?.name || "Server"} · ${channel.kind === "voice" ? "Voice & video channel" : "Text channel"}`);
  closeSidebar();
  await loadMessages({ channelId: channel.id });
  await subscribeToMessages({ channelId: channel.id });
}

async function loadConversations() {
  const { data, error } = await supabase
    .from("huddle_conversation_members")
    .select("conversation_id, huddle_conversations(id, kind, name, created_by, created_at)")
    .eq("user_id", session.user.id)
    .order("joined_at", { ascending: false });
  if (error) throw error;
  conversations = (data || []).map((row) => row.huddle_conversations).filter(Boolean);
  const ids = conversations.map((conversation) => conversation.id);
  conversationProfiles = new Map();
  if (ids.length) {
    const { data: members, error: memberError } = await supabase
      .from("huddle_conversation_members")
      .select("conversation_id, user_id")
      .in("conversation_id", ids)
      .neq("user_id", session.user.id);
    if (memberError) throw memberError;
    const userIds = [...new Set((members || []).map((member) => member.user_id))];
    if (userIds.length) {
      const { data: memberProfiles, error: profileError } = await supabase
        .from("huddle_profiles")
        .select("id, username, display_name")
        .in("id", userIds);
      if (profileError) throw profileError;
      const profileById = new Map((memberProfiles || []).map((profile) => [profile.id, profile]));
      for (const member of members || []) {
        const list = conversationProfiles.get(member.conversation_id) || [];
        const profile = profileById.get(member.user_id);
        if (profile) list.push(profile);
        conversationProfiles.set(member.conversation_id, list);
      }
      await loadUserBadges(userIds);
    }
  }
  renderConversations();
}

function conversationTitle(conversation) {
  if (conversation.name) return conversation.name;
  const members = conversationProfiles.get(conversation.id) || [];
  if (conversation.kind === "direct") return members[0]?.display_name || members[0]?.username || "Direct message";
  return members.map((profile) => profile.display_name || profile.username).slice(0, 3).join(", ") || "Group message";
}

function renderConversations() {
  el.dmList.replaceChildren();
  el.dmEmpty.hidden = conversations.length > 0;
  for (const conversation of conversations) {
    const button = document.createElement("button");
    button.className = `dm-item${currentConversation?.id === conversation.id ? " is-selected" : ""}`;
    button.type = "button";
    const avatar = document.createElement("span");
    avatar.className = "dm-avatar";
    avatar.textContent = initials(conversationTitle(conversation));
    const name = document.createElement("span");
    name.className = "dm-name";
    name.textContent = conversationTitle(conversation);
    button.append(avatar, name);
    button.addEventListener("click", () => selectConversation(conversation));
    el.dmList.append(button);
  }
}

async function selectConversation(conversation) {
  currentConversation = conversation;
  currentChannel = null;
  activeView = "conversation";
  setWorkspaceMode("default");
  el.ownerView.hidden = true;
  el.ownerButton.classList.remove("is-selected");
  el.headerTools.hidden = false;
  el.serverSection.hidden = true;
  el.workspaceName.textContent = "Direct messages";
  el.workspaceSubtitle.textContent = "Your conversations";
  el.workspaceAvatar.textContent = "H";
  $("#invite-members").hidden = true;
  renderServers();
  renderConversations();
  closeSidebar();
  el.friendsView.hidden = true;
  el.dashboardView.hidden = true;
  el.exploreView.hidden = true;
  el.exploreButton.classList.remove("is-selected");
  el.chatView.hidden = false;
  el.serverEmpty.hidden = true;
  el.messageScroll.hidden = false;
  el.messageForm.hidden = false;
  el.friendsButton.classList.remove("is-selected");
  el.startCall.hidden = false;
  el.searchContainer.hidden = false;
  el.messageSearch.value = "";
  el.messageInput.placeholder = `Message ${conversationTitle(conversation)}`;
  el.welcomeTitle.textContent = `This is the start of your conversation with ${conversationTitle(conversation)}.`;
  el.channelWelcome.querySelector(".welcome-hash").textContent = "✉";
  setHeader(conversationTitle(conversation), conversation.kind === "group" ? "Group conversation" : "Direct message", "✉");
  await loadMessages({ conversationId: conversation.id });
  await subscribeToMessages({ conversationId: conversation.id });
}

async function showDashboard() {
  activeView = "dashboard";
  currentChannel = null;
  currentConversation = null;
  setWorkspaceMode("dashboard");
  el.ownerView.hidden = true;
  el.ownerButton.classList.remove("is-selected");
  el.friendsButton.classList.remove("is-selected");
  el.exploreButton.classList.remove("is-selected");
  el.serverSection.hidden = true;
  $("#invite-members").hidden = true;
  el.headerTools.hidden = true;
  el.chatView.hidden = true;
  el.friendsView.hidden = true;
  el.exploreView.hidden = true;
  el.dashboardView.hidden = false;
  closeSidebar();
  renderServers();
  const hour = new Date().getHours();
  el.dashboardGreeting.textContent = hour < 12 ? "Good morning," : hour < 17 ? "Good afternoon," : "Good evening,";
  el.dashboardName.textContent = displayName(session.user);
  await loadDashboard();
}

async function loadDashboard() {
  const serverIds = servers.map((server) => server.id);
  dashboardMemberCounts = new Map();
  dashboardChannelCount = 0;
  if (serverIds.length) {
    try {
      const [channelResult, memberResult] = await Promise.all([
        supabase.from("huddle_channels").select("server_id").in("server_id", serverIds),
        supabase.from("huddle_server_members").select("server_id").in("server_id", serverIds),
      ]);
      if (channelResult.error) throw channelResult.error;
      if (memberResult.error) throw memberResult.error;
      dashboardChannelCount = channelResult.data?.length || 0;
      for (const member of memberResult.data || []) {
        dashboardMemberCounts.set(member.server_id, (dashboardMemberCounts.get(member.server_id) || 0) + 1);
      }
      el.dashboardFeedback.hidden = true;
    } catch (error) {
      el.dashboardFeedback.textContent = `Network stats are unavailable: ${friendlyError(error)}`;
      el.dashboardFeedback.hidden = false;
    }
  } else {
    el.dashboardFeedback.hidden = true;
  }
  renderDashboard();
}

function renderDashboard() {
  el.dashboardNetworkCount.textContent = String(servers.length);
  el.dashboardChannelCount.textContent = String(dashboardChannelCount);
  el.dashboardActivity.textContent = onlineUsers.size ? "Active" : "Ready";
  el.dashboardNetworkList.replaceChildren();
  if (!servers.length) {
    const empty = document.createElement("p");
    empty.className = "dashboard-empty";
    empty.textContent = "Your networks will show up here. Create one or explore public communities to get started.";
    el.dashboardNetworkList.append(empty);
    return;
  }
  for (const server of servers) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "dashboard-network-card";
    card.dataset.serverId = server.id;
    card.setAttribute("aria-label", `Open ${server.name}`);
    const avatar = document.createElement("span");
    avatar.className = "dashboard-network-avatar";
    if (typeof server.icon_url === "string" && /^https?:\/\//i.test(server.icon_url)) {
      const image = document.createElement("img");
      image.src = server.icon_url;
      image.alt = "";
      avatar.append(image);
    } else {
      avatar.textContent = initials(server.name);
    }
    const copy = document.createElement("span");
    copy.className = "dashboard-network-copy";
    const name = document.createElement("strong");
    name.textContent = server.name;
    const count = document.createElement("small");
    const members = dashboardMemberCounts.get(server.id) || 0;
    count.textContent = `${members} member${members === 1 ? "" : "s"}`;
    copy.append(name, count);
    const description = document.createElement("span");
    description.className = "dashboard-network-description";
    description.textContent = server.description || `A ${server.category || "community"} network`;
    card.append(avatar, copy, description);
    el.dashboardNetworkList.append(card);
  }
}

async function showFriends() {
  activeView = "friends";
  currentChannel = null;
  currentConversation = null;
  setWorkspaceMode("default");
  el.ownerView.hidden = true;
  el.ownerButton.classList.remove("is-selected");
  el.exploreButton.classList.remove("is-selected");
  closeSidebar();
  renderConversations();
  renderServers();
  el.friendsButton.classList.add("is-selected");
  el.serverSection.hidden = true;
  $("#invite-members").hidden = true;
  el.workspaceName.textContent = "Direct messages";
  el.workspaceSubtitle.textContent = "Your conversations";
  el.workspaceAvatar.textContent = "H";
  el.headerTools.hidden = true;
  el.chatView.hidden = true;
  el.friendsView.hidden = false;
  el.dashboardView.hidden = true;
  el.exploreView.hidden = true;
  el.exploreButton.classList.remove("is-selected");
  setHeader("Friends", "Find your people and start a conversation.", "♙");
  try {
    await Promise.all([loadFriendships(), loadConversations()]);
    renderFriends();
  } catch (error) {
    setFriendFeedback(`Could not load friends: ${friendlyError(error)}`, true);
  }
}

function setExploreFeedback(message, isError = false) {
  el.exploreFeedback.textContent = message;
  el.exploreFeedback.classList.toggle("is-error", isError);
  el.exploreFeedback.hidden = !message;
}

async function showExplore() {
  activeView = "explore";
  currentChannel = null;
  currentConversation = null;
  setWorkspaceMode("default");
  el.ownerView.hidden = true;
  el.ownerButton.classList.remove("is-selected");
  el.friendsButton.classList.remove("is-selected");
  el.exploreButton.classList.add("is-selected");
  el.serverSection.hidden = true;
  $("#invite-members").hidden = true;
  el.headerTools.hidden = true;
  el.chatView.hidden = true;
  el.friendsView.hidden = true;
  el.dashboardView.hidden = true;
  el.exploreView.hidden = false;
  el.workspaceName.textContent = "Explore";
  el.workspaceSubtitle.textContent = "Public networks";
  el.workspaceAvatar.textContent = "⌕";
  setHeader("Explore", "Discover public communities and find your next conversation.", "⌕");
  closeSidebar();
  await loadPublicServers();
}

async function loadPublicServers() {
  setExploreFeedback("Loading public networks…");
  el.exploreList.replaceChildren();
  try {
    const { data, error } = await supabase.rpc("huddle_list_public_servers");
    if (error) throw error;
    publicServers = data || [];
    renderPublicServers();
    if (!publicServers.length) setExploreFeedback("No public networks are available yet.");
  } catch (error) {
    publicServers = [];
    setExploreFeedback(`Could not load public networks: ${friendlyError(error)}`, true);
  }
}

function renderPublicServers() {
  const query = el.exploreSearch.value.trim().toLowerCase();
  const filtered = publicServers.filter((server) =>
    [server.name, server.description, server.category]
      .some((value) => typeof value === "string" && value.toLowerCase().includes(query)),
  );
  el.exploreList.replaceChildren();
  if (!filtered.length && publicServers.length) {
    setExploreFeedback("No networks match your search.");
    return;
  }
  for (const server of filtered) {
    const card = document.createElement("article");
    card.className = "network-card";
    const banner = document.createElement("div");
    banner.className = "network-banner";
    if (typeof server.banner_url === "string" && /^https?:\/\//i.test(server.banner_url)) {
      const image = document.createElement("img");
      image.src = server.banner_url;
      image.alt = "";
      banner.append(image);
    }
    const body = document.createElement("div");
    body.className = "network-card-body";
    const heading = document.createElement("div");
    heading.className = "network-card-heading";
    const avatar = document.createElement("span");
    avatar.className = "network-avatar";
    if (typeof server.icon_url === "string" && /^https?:\/\//i.test(server.icon_url)) {
      const image = document.createElement("img");
      image.src = server.icon_url;
      image.alt = "";
      avatar.append(image);
    } else {
      avatar.textContent = initials(server.name);
    }
    const title = document.createElement("div");
    title.className = "network-card-title";
    const name = document.createElement("strong");
    name.textContent = server.name;
    title.append(name);
    if (server.is_verified) {
      const verified = document.createElement("span");
      verified.className = "verified-mark";
      verified.textContent = "✓";
      verified.title = "Verified network";
      title.append(verified);
    }
    heading.append(avatar, title);
    const description = document.createElement("p");
    description.className = "network-description";
    description.textContent = server.description || `A public ${server.category || "community"} network.`;
    const details = document.createElement("div");
    details.className = "network-card-details";
    const category = document.createElement("span");
    category.textContent = server.category || "Community";
    const count = document.createElement("span");
    count.textContent = `${server.member_count || 0} member${server.member_count === 1 ? "" : "s"}`;
    details.append(category, count);
    const join = actionButton("Join network", "join-public-network", server.id, "primary-button");
    join.classList.add("network-join-button");
    body.append(heading, description, details, join);
    card.append(banner, body);
    el.exploreList.append(card);
  }
  setExploreFeedback("");
}

async function joinPublicNetwork(serverId, button) {
  setBusy(button, true, "Joining…");
  try {
    const { data: joinedId, error } = await supabase.rpc("join_huddle_public_server", {
      p_server_id: serverId,
    });
    if (error) throw error;
    await loadServers();
    const server = servers.find((item) => item.id === joinedId);
    if (!server) throw new Error("Joined the network, but couldn't load it. Refresh and try again.");
    await showFriends();
    await selectServer(server);
    showToast(`You joined ${server.name}.`);
  } catch (error) {
    showToast(`Could not join network: ${friendlyError(error)}`, "error");
    setBusy(button, false, "Joining…");
  }
}

async function ownerRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      method: options.method || "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch {
    throw new Error("The owner service could not be reached. Check the Vercel deployment and try again.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(result.error || "The owner request failed."), { status: response.status });
  }
  return result;
}

function setOwnerMessage(message, isError = true) {
  el.ownerMessage.textContent = message;
  el.ownerMessage.classList.toggle("is-error", isError);
  el.ownerMessage.hidden = !message;
}

async function refreshOwnerAccess() {
  ownerAccess = false;
  ownerReady = false;
  el.ownerButton.hidden = true;
  try {
    const result = await ownerRequest("/api/owner?action=identity");
    ownerAccess = result.isOwner === true;
    ownerReady = result.ready === true;
    el.ownerButton.hidden = !ownerAccess;
    if (ownerAccess && !ownerReady) {
      setOwnerMessage("Owner tools need SUPABASE_SERVICE_ROLE_KEY added to Vercel before they can manage accounts.");
    }
  } catch (error) {
    if (error.status !== 403) console.error("Could not verify Huddle owner access:", error.message);
  }
}

async function showOwnerConsole() {
  if (!ownerAccess) return;
  activeView = "owner";
  setWorkspaceMode("default");
  closeSidebar();
  el.ownerButton.classList.add("is-selected");
  el.friendsButton.classList.remove("is-selected");
  el.exploreButton.classList.remove("is-selected");
  el.ownerView.hidden = false;
  el.chatView.hidden = true;
  el.friendsView.hidden = true;
  el.dashboardView.hidden = true;
  el.exploreView.hidden = true;
  el.headerTools.hidden = true;
  el.serverSection.hidden = true;
  $("#invite-members").hidden = true;
  el.workspaceName.textContent = "Owner console";
  el.workspaceSubtitle.textContent = "Platform administration";
  el.workspaceAvatar.textContent = "✳";
  setHeader("Owner console", "Manage Lightning accounts, badges, and network access.", "⚙");
  if (!ownerReady) {
    setOwnerMessage("Add SUPABASE_SERVICE_ROLE_KEY to Vercel as a server-only environment variable, then redeploy.");
    return;
  }
  setOwnerMessage("");
  await Promise.all([loadOwnerUsers(true), loadOwnerServers()]);
}

async function loadOwnerUsers(reset = false) {
  if (!ownerReady || ownerLoading) return;
  if (reset) {
    ownerPage = 0;
    ownerHasMore = false;
    ownerUsers = [];
  }
  ownerLoading = true;
  el.ownerLoadMore.disabled = true;
  try {
    const page = ownerPage + 1;
    const result = await ownerRequest(`/api/owner?action=users&page=${page}`);
    ownerUsers.push(...result.users);
    ownerPage = result.page;
    ownerHasMore = result.hasMore;
    el.ownerLoadMore.hidden = !ownerHasMore;
    el.ownerUserCount.textContent = `${ownerUsers.length} account${ownerUsers.length === 1 ? "" : "s"} loaded`;
    renderOwnerUsers();
  } catch (error) {
    setOwnerMessage(error.message);
  } finally {
    ownerLoading = false;
    el.ownerLoadMore.disabled = false;
  }
}

async function loadOwnerServers() {
  if (!ownerReady) return;
  try {
    const result = await ownerRequest("/api/owner?action=servers");
    renderOwnerServers(result.servers || []);
  } catch (error) {
    setOwnerMessage(error.message);
  }
}

function renderOwnerUsers() {
  const search = el.ownerUserSearch.value.trim().toLowerCase();
  const visibleUsers = ownerUsers.filter((user) => {
    const name = user.profile?.display_name || user.profile?.username || "";
    return `${user.email} ${name} ${user.profile?.username || ""}`.toLowerCase().includes(search);
  });
  el.ownerUserList.replaceChildren();
  if (!visibleUsers.length) {
    const empty = document.createElement("p");
    empty.className = "empty-friends";
    empty.textContent = search ? "No accounts match that search." : "No accounts found.";
    el.ownerUserList.append(empty);
    return;
  }

  for (const user of visibleUsers) {
    const row = document.createElement("div");
    row.className = "owner-user-row";
    row.dataset.userId = user.id;
    const identity = document.createElement("span");
    identity.className = "owner-user-identity";
    const name = document.createElement("strong");
    name.textContent = user.profile?.display_name || user.profile?.username || user.email || "Lightning member";
    const email = document.createElement("small");
    email.textContent = user.email || "No email";
    identity.append(name, email);

    const badges = document.createElement("span");
    badges.className = "owner-badges";
    for (const badge of user.badges) {
      const pill = document.createElement("span");
      pill.className = "user-badge";
      pill.textContent = BADGE_LABELS[badge] || badge;
      badges.append(pill);
    }

    const ownAccount = user.email?.toLowerCase() === session.user.email?.toLowerCase();
    if (!ownAccount) {
      const badgeActions = document.createElement("div");
      badgeActions.className = "owner-badge-actions";
      const badgeSelect = document.createElement("select");
      badgeSelect.dataset.badgeSelect = "true";
      badgeSelect.setAttribute("aria-label", `Choose badge for ${user.email}`);
      for (const [value, label] of Object.entries(BADGE_LABELS)) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        badgeSelect.append(option);
      }
      const grant = ownerActionButton("Give", "grant-badge", { userId: user.id });
      const remove = ownerActionButton("Remove", "remove-badge", { userId: user.id });
      badgeActions.append(badgeSelect, grant, remove);

      const actions = document.createElement("div");
      actions.className = "owner-user-actions";
      const banned = Boolean(user.bannedUntil && Date.parse(user.bannedUntil) > Date.now());
      const status = document.createElement("span");
      status.className = `owner-status${banned ? " is-banned" : ""}`;
      status.textContent = banned ? "Suspended / banned" : "Active";
      if (banned) {
        actions.append(status, ownerActionButton("Restore", "unban", { userId: user.id }));
      } else {
        const duration = document.createElement("select");
        duration.dataset.durationSelect = "true";
        duration.setAttribute("aria-label", `Suspension duration for ${user.email}`);
        for (const [value, label] of [["1h", "1 hour"], ["24h", "1 day"], ["168h", "7 days"], ["720h", "30 days"]]) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = label;
          duration.append(option);
        }
        actions.append(
          status,
          duration,
          ownerActionButton("Suspend", "suspend", { userId: user.id }),
          ownerActionButton("Ban", "ban", { userId: user.id, danger: true }),
        );
      }
      row.append(identity, badges, badgeActions, actions);
    } else {
      const status = document.createElement("span");
      status.className = "owner-status";
      status.textContent = "Owner";
      row.append(identity, badges, status);
    }
    el.ownerUserList.append(row);
  }
}

function renderOwnerServers(serversToRender) {
  el.ownerServerList.replaceChildren();
  if (!serversToRender.length) {
    const empty = document.createElement("p");
    empty.className = "empty-friends";
    empty.textContent = "No servers have been created yet.";
    el.ownerServerList.append(empty);
    return;
  }
  for (const server of serversToRender) {
    const row = document.createElement("div");
    row.className = "owner-server-row";
    const name = document.createElement("strong");
    name.textContent = server.name;
    const created = document.createElement("span");
    created.textContent = `Created ${new Date(server.created_at).toLocaleDateString()}`;
    const action = server.joined ? "leave-server" : "join-server";
    const label = !server.joined
      ? "Join to inspect"
      : server.membershipRole === "owner"
        ? "Owned"
        : "Leave";
    const button = ownerActionButton(label, action, { serverId: server.id });
    button.disabled = server.membershipRole === "owner";
    row.append(name, created, button);
    el.ownerServerList.append(row);
  }
}

async function handleOwnerAction(button) {
  const action = button.dataset.ownerAction;
  const targetRow = button.closest(".owner-user-row");
  const targetUserId = button.dataset.targetUserId || targetRow?.dataset.userId;
  const badge = targetRow?.querySelector("[data-badge-select]")?.value;
  const duration = targetRow?.querySelector("[data-duration-select]")?.value;
  const serverId = button.dataset.serverId;
  if (action === "suspend" || action === "ban" || action === "unban") {
    const user = ownerUsers.find((item) => item.id === targetUserId);
    const description = action === "suspend"
      ? `Suspend ${user?.email} for ${duration}?`
      : action === "ban"
        ? `Ban ${user?.email}? This blocks sign-in for a very long time.`
        : `Restore access for ${user?.email}?`;
    if (!window.confirm(description)) return;
  }
  setBusy(button, true, "Working…");
  setOwnerMessage("");
  try {
    const request = action === "join-server" || action === "leave-server"
      ? { action, serverId }
      : { action, targetUserId, badge, duration };
    await ownerRequest("/api/owner", { method: "POST", body: request });
    if (action === "join-server" || action === "leave-server") {
      setOwnerMessage(action === "join-server"
        ? "You joined the server. Select it from the server list to inspect it."
        : "You left the server.", false);
      await Promise.all([loadServers(), loadOwnerServers()]);
    } else {
      setOwnerMessage(action === "grant-badge" ? "Badge added." : action === "remove-badge" ? "Badge removed." : "Account access updated.", false);
      await loadOwnerUsers(true);
      await loadUserBadges([targetUserId]);
      renderFriends();
      renderMessages();
    }
  } catch (error) {
    setOwnerMessage(error.message);
  } finally {
    setBusy(button, false, "Working…");
  }
}

async function loadFriendships() {
  const { data, error } = await supabase
    .from("huddle_friendships")
    .select("requester_id, recipient_id, status, created_at")
    .or(`requester_id.eq.${session.user.id},recipient_id.eq.${session.user.id}`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  friendships = data || [];
  const otherIds = [...new Set(friendships.map((friendship) =>
    friendship.requester_id === session.user.id ? friendship.recipient_id : friendship.requester_id))];
  profiles = new Map();
  if (otherIds.length) {
    const { data: friendProfiles, error: profileError } = await supabase
      .from("huddle_profiles")
      .select("id, username, display_name")
      .in("id", otherIds);
    if (profileError) throw profileError;
    profiles = new Map((friendProfiles || []).map((profile) => [profile.id, profile]));
  }
  await loadUserBadges(otherIds);
}

function setFriendFeedback(message, isError = false) {
  el.friendFeedback.textContent = message;
  el.friendFeedback.classList.toggle("is-error", isError);
  el.friendFeedback.hidden = !message;
}

function renderFriends() {
  const accepted = friendships.filter((item) => item.status === "accepted");
  const pending = friendships.filter((item) => item.status === "pending");
  const onlineFriends = accepted.filter((item) => {
    const otherId = item.requester_id === session.user.id ? item.recipient_id : item.requester_id;
    return onlineUsers.has(otherId);
  });
  const visible = activeFriendTab === "online" ? onlineFriends : accepted;
  el.friendList.replaceChildren();
  el.pendingList.replaceChildren();
  el.pendingCount.textContent = String(pending.filter((item) => item.recipient_id === session.user.id).length);
  el.pendingCount.hidden = !pending.some((item) => item.recipient_id === session.user.id);
  const showPending = activeFriendTab === "pending";
  el.pendingList.hidden = !showPending;
  el.friendList.hidden = showPending;
  if (showPending) {
    const incoming = pending.filter((item) => item.recipient_id === session.user.id);
    if (!incoming.length) {
      el.pendingList.append(emptyMessage("No pending friend requests."));
      return;
    }
    for (const friendship of incoming) {
      const profile = profiles.get(friendship.requester_id);
      const row = createFriendRow(profile, false);
      const actions = document.createElement("div");
      actions.className = "friend-actions";
      actions.append(
        actionButton("Accept", "accept-friend", friendship.requester_id, "primary"),
        actionButton("Decline", "decline-friend", friendship.requester_id),
      );
      row.append(actions);
      el.pendingList.append(row);
    }
    return;
  }
  if (!visible.length) {
    el.friendList.append(emptyMessage(activeFriendTab === "online" ? "No friends are online right now." : "No friends yet. Add someone by username to get started."));
    return;
  }
  for (const friendship of visible) {
    const otherId = friendship.requester_id === session.user.id ? friendship.recipient_id : friendship.requester_id;
    const profile = profiles.get(otherId);
    const row = createFriendRow(profile, onlineUsers.has(otherId));
    row.append(actionButton("Message", "open-dm", otherId, "primary"));
    el.friendList.append(row);
  }
}

function emptyMessage(message) {
  const node = document.createElement("p");
  node.className = "empty-friends";
  node.textContent = message;
  return node;
}

function createFriendRow(profile, online) {
  const row = document.createElement("div");
  row.className = "friend-row";
  const avatarWrap = document.createElement("span");
  avatarWrap.className = online ? "friend-presence" : "";
  const avatar = document.createElement("span");
  avatar.className = "friend-avatar";
  avatar.textContent = initials(profile?.display_name || profile?.username);
  avatarWrap.append(avatar);
  const copy = document.createElement("span");
  copy.className = "friend-copy";
  const name = document.createElement("strong");
  name.textContent = profile?.display_name || profile?.username || "Lightning member";
  appendUserBadges(name, profile?.id);
  const handle = document.createElement("small");
  handle.textContent = profile?.username ? `@${profile.username}${online ? " · Online" : ""}` : online ? "Online" : "Lightning member";
  copy.append(name, handle);
  row.append(avatarWrap, copy);
  return row;
}

function actionButton(label, action, id, kind = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = id;
  if (kind) button.classList.add(kind);
  return button;
}

function ownerActionButton(label, action, attributes = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.dataset.ownerAction = action;
  if (attributes.userId) button.dataset.targetUserId = attributes.userId;
  if (attributes.serverId) button.dataset.serverId = attributes.serverId;
  if (attributes.danger) button.classList.add("danger");
  return button;
}

async function addFriend(event) {
  event.preventDefault();
  const username = el.friendUsername.value.trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    setFriendFeedback("Enter a valid username (3–24 letters, numbers, or underscores).", true);
    return;
  }
  const button = $("#add-friend-button");
  setBusy(button, true, "Sending…");
  setFriendFeedback("");
  let feedback = "";
  try {
    const { data: profile, error } = await supabase
      .from("huddle_profiles")
      .select("id, username")
      .eq("username", username)
      .maybeSingle();
    if (error) throw error;
    if (!profile) throw new Error("No Lightning account has that username.");
    if (profile.id === session.user.id) throw new Error("You can't add yourself as a friend.");
    const { data: existing, error: existingError } = await supabase
      .from("huddle_friendships")
      .select("requester_id, recipient_id, status")
      .or(`and(requester_id.eq.${session.user.id},recipient_id.eq.${profile.id}),and(requester_id.eq.${profile.id},recipient_id.eq.${session.user.id})`)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing?.status === "accepted") throw new Error("You're already friends.");
    if (existing?.status === "pending") throw new Error("A friend request is already pending.");
    if (existing?.status === "declined" && existing.requester_id === session.user.id) {
      const { error: resendError } = await supabase.from("huddle_friendships")
        .update({ status: "pending" })
        .eq("requester_id", session.user.id)
        .eq("recipient_id", profile.id);
      if (resendError) throw resendError;
    } else if (existing?.status === "declined") {
      const { error: acceptError } = await supabase.from("huddle_friendships")
        .update({ status: "accepted" })
        .eq("requester_id", profile.id)
        .eq("recipient_id", session.user.id);
      if (acceptError) throw acceptError;
      feedback = `You and @${profile.username} are now friends.`;
    } else {
      const { error: requestError } = await supabase.from("huddle_friendships").insert({
        requester_id: session.user.id,
        recipient_id: profile.id,
        status: "pending",
      });
      if (requestError) throw requestError;
    }
    el.friendUsername.value = "";
    await loadFriendships();
    renderFriends();
    setFriendFeedback(feedback || `Friend request sent to @${profile.username}.`);
  } catch (error) {
    setFriendFeedback(friendlyError(error), true);
  } finally {
    setBusy(button, false, "Sending…");
  }
}

async function handleFriendAction(action, otherUserId) {
  const isIncoming = action === "accept-friend" || action === "decline-friend";
  if (isIncoming) {
    const status = action === "accept-friend" ? "accepted" : "declined";
    const { error } = await supabase.from("huddle_friendships")
      .update({ status })
      .eq("requester_id", otherUserId)
      .eq("recipient_id", session.user.id);
    if (error) {
      showToast(`Could not update request: ${friendlyError(error)}`, "error");
      return;
    }
    await loadFriendships();
    renderFriends();
    if (status === "accepted") showToast("Friend request accepted.");
    return;
  }
  if (action === "open-dm") await openDirectMessage(otherUserId);
}

async function openDirectMessage(otherUserId) {
  try {
    const { data: conversationId, error } = await supabase.rpc("huddle_create_direct_conversation", {
      target_user: otherUserId,
    });
    if (error) throw error;
    await loadConversations();
    const newConversation = conversations.find((item) => item.id === conversationId);
    if (!newConversation) throw new Error("The conversation was created but could not be loaded.");
    await selectConversation(newConversation);
  } catch (error) {
    showToast(`Could not start conversation: ${friendlyError(error)}`, "error");
  }
}

async function createGroupMessage(event) {
  event.preventDefault();
  setDialogError(el.groupError, "");
  const selectedIds = $$('input[name="group-member"]:checked', el.groupFriendPicker).map((input) => input.value);
  if (selectedIds.length < 2) {
    setDialogError(el.groupError, "Choose at least two friends for a group conversation.");
    return;
  }
  const button = $("#create-group-button");
  setBusy(button, true, "Creating…");
  try {
    const name = el.groupName.value.trim();
    const { data: conversationId, error } = await supabase.rpc("huddle_create_group_conversation", {
      p_name: name || null,
      p_member_ids: selectedIds,
    });
    if (error) throw error;
    await loadConversations();
    el.groupDialog.close();
    el.groupForm.reset();
    const newConversation = conversations.find((item) => item.id === conversationId);
    if (!newConversation) throw new Error("The conversation was created but could not be loaded.");
    await selectConversation(newConversation);
  } catch (error) {
    setDialogError(el.groupError, friendlyError(error));
  } finally {
    setBusy(button, false, "Creating…");
  }
}

async function openGroupDialog() {
  setDialogError(el.groupError, "");
  const accepted = friendships.filter((item) => item.status === "accepted");
  el.groupFriendPicker.replaceChildren();
  if (!accepted.length) {
    el.groupFriendPicker.append(emptyMessage("Add friends before starting a group message."));
  } else {
    for (const friendship of accepted) {
      const userId = friendship.requester_id === session.user.id ? friendship.recipient_id : friendship.requester_id;
      const profile = profiles.get(userId);
      const label = document.createElement("label");
      label.className = "group-friend-option";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "group-member";
      checkbox.value = userId;
      const title = document.createElement("span");
      title.textContent = profile?.display_name || profile?.username || "Lightning member";
      label.append(checkbox, title);
      el.groupFriendPicker.append(label);
    }
  }
  el.groupDialog.showModal();
}

function parseInvite(value) {
  const input = value.trim();
  try {
    const url = new URL(input);
    const fromQuery = url.searchParams.get("invite");
    if (fromQuery) return fromQuery;
    const pathPart = url.pathname.split("/").filter(Boolean).pop();
    if (pathPart) return pathPart;
  } catch {
    return input.replace(/^\/?invite\//i, "").trim();
  }
  return input;
}

async function joinServerByInvite(rawCode) {
  const code = parseInvite(rawCode);
  if (!/^[a-f0-9]{8,32}$/i.test(code)) throw new Error("That invite code doesn't look valid.");
  const { data, error } = await supabase.rpc("join_huddle_server", { p_invite_code: code });
  if (error) throw error;
  await loadServers();
  const server = servers.find((item) => item.id === data);
  if (!server) throw new Error("Joined the server, but couldn't load it. Refresh and try again.");
  await selectServer(server);
}

async function handleInviteFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const invite = params.get("invite");
  if (!invite) return false;
  params.delete("invite");
  const nextUrl = `${window.location.pathname}${params.size ? `?${params}` : ""}${window.location.hash}`;
  history.replaceState(null, "", nextUrl);
  try {
    await joinServerByInvite(invite);
    showToast("You joined the server.");
    return true;
  } catch (error) {
    showToast(`Could not join server: ${friendlyError(error)}`, "error");
    return false;
  }
}

async function createServer(event) {
  event.preventDefault();
  setDialogError(el.serverError, "");
  const name = el.serverName.value.trim();
  if (name.length < 2 || name.length > 60) {
    setDialogError(el.serverError, "Server names must be between 2 and 60 characters.");
    return;
  }
  const button = $("#create-server-button");
  setBusy(button, true, "Creating…");
  try {
    const description = el.serverDescription.value.trim().slice(0, 500);
    const { data: server, error } = await supabase
      .from("huddle_servers")
      .insert({
        name,
        description,
        category: el.serverCategory.value,
        visibility: el.serverVisibility.value,
        owner_id: session.user.id,
      })
      .select("id, name, description, category, visibility, invite_code, icon_url, banner_url, is_verified, features")
      .single();
    if (error) throw error;
    await loadServers();
    el.serverDialog.close();
    el.serverForm.reset();
    await selectServer(servers.find((item) => item.id === server.id) || server);
  } catch (error) {
    setDialogError(el.serverError, friendlyError(error));
  } finally {
    setBusy(button, false, "Creating…");
  }
}

async function importBase44Archive(event) {
  event.preventDefault();
  el.base44ImportMessage.hidden = true;
  el.base44ImportMessage.classList.remove("is-error");
  const file = el.base44ImportFile.files?.[0];
  setBusy(el.base44ImportSubmit, true, "Importing…");
  try {
    const archive = await parseBase44Archive(file);
    if (!archive.networks.length) throw new Error("This archive contains no networks to import.");
    const result = await importBase44Data(supabase, session.user.id, archive);
    await loadServers();
    if (activeView === "dashboard") await loadDashboard();
    el.base44ImportMessage.textContent =
      `Added ${result.createdServers} server${result.createdServers === 1 ? "" : "s"} and ${result.importedChannels} channel${result.importedChannels === 1 ? "" : "s"}. ` +
      `${result.reusedServers} previously imported server${result.reusedServers === 1 ? " was" : "s were"} reused; ${result.skippedChannels} channel${result.skippedChannels === 1 ? " was" : "s were"} skipped. ` +
      "Members, friends, and messages were not imported because their account IDs are from Base44.";
    el.base44ImportMessage.hidden = false;
    showToast("Base44 archive imported.");
  } catch (error) {
    if (error.message?.startsWith("Import paused")) {
      try {
        await loadServers();
      } catch (refreshError) {
        console.error("Could not refresh servers after a partial import:", refreshError);
      }
    }
    el.base44ImportMessage.textContent = error.message || "The archive could not be imported.";
    el.base44ImportMessage.classList.add("is-error");
    el.base44ImportMessage.hidden = false;
  } finally {
    setBusy(el.base44ImportSubmit, false, "Importing…");
  }
}

async function createChannel(event) {
  event.preventDefault();
  setDialogError(el.channelError, "");
  if (!currentServer) {
    setDialogError(el.channelError, "Choose a server first.");
    return;
  }
  const name = el.channelName.value.trim().toLowerCase().replace(/\s+/g, "-");
  if (!/^[a-z0-9][a-z0-9_-]{0,29}$/.test(name)) {
    setDialogError(el.channelError, "Use 1–30 lowercase letters, numbers, dashes, or underscores.");
    return;
  }
  const button = $("#create-channel-button");
  setBusy(button, true, "Creating…");
  try {
    const channelType = el.channelKind.value;
    const kind = channelType === "voice" || channelType === "video" ? "voice" : "text";
    const { data: channel, error } = await supabase
      .from("huddle_channels")
      .insert({
        server_id: currentServer.id,
        name,
        kind,
        channel_type: channelType,
        category: el.channelCategory.value.trim().slice(0, 50) || "General",
        created_by: session.user.id,
      })
      .select("id, server_id, name, kind, channel_type, category, description, sort_order, is_private, created_at")
      .single();
    if (error) throw error;
    channels.push(channel);
    renderChannels();
    el.channelDialog.close();
    el.channelForm.reset();
    await selectChannel(channel);
  } catch (error) {
    setDialogError(el.channelError, friendlyError(error));
  } finally {
    setBusy(button, false, "Creating…");
  }
}

function openInviteDialog() {
  if (!currentServer?.invite_code) {
    showToast("Select a server to invite people.", "error");
    return;
  }
  const inviteUrl = new URL("/", window.location.origin);
  inviteUrl.searchParams.set("invite", currentServer.invite_code);
  el.inviteLink.value = inviteUrl.toString();
  setDialogError(el.inviteError, "");
  el.inviteDialog.showModal();
}

async function copyInvite() {
  try {
    await navigator.clipboard.writeText(el.inviteLink.value);
    setDialogError(el.inviteError, "Invite link copied.");
  } catch {
    el.inviteLink.select();
    const copied = document.execCommand("copy");
    setDialogError(el.inviteError, copied ? "Invite link copied." : "Select and copy the link manually.");
  }
}

async function loadMessages(target) {
  const generation = ++messageLoadGeneration;
  messages = [];
  el.messageList.replaceChildren();
  el.messageEmpty.hidden = true;
  el.channelWelcome.hidden = false;
  const query = supabase.from("huddle_messages")
    .select("id, channel_id, conversation_id, author_id, body, created_at, edited_at");
  const filtered = target.channelId
    ? query.eq("channel_id", target.channelId)
    : query.eq("conversation_id", target.conversationId);
  const { data, error } = await filtered.order("created_at", { ascending: false }).limit(100);
  if (generation !== messageLoadGeneration) return;
  if (error) {
    setBanner(`Could not load messages: ${friendlyError(error)} Check that huddle-setup.sql has been applied in Supabase.`);
    return;
  }
  messages = (data || []).reverse();
  const authorIds = [...new Set(messages.map((message) => message.author_id).filter((id) => id !== session.user.id))];
  if (authorIds.length) {
    const { data: authors, error: authorError } = await supabase
      .from("huddle_profiles")
      .select("id, username, display_name")
      .in("id", authorIds);
    if (authorError) {
      console.error("Could not load message author profiles:", authorError.message);
    } else {
      for (const author of authors || []) profiles.set(author.id, author);
    }
  }
  await loadUserBadges([...authorIds, session.user.id]);
  renderMessages();
  el.messageScroll.scrollTop = el.messageScroll.scrollHeight;
}

async function subscribeToMessages(target) {
  await removeSubscription(messageSubscription);
  const id = target.channelId || target.conversationId;
  const column = target.channelId ? "channel_id" : "conversation_id";
  messageSubscription = supabase.channel(`huddle:messages:${column}:${id}`)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "huddle_messages",
      filter: `${column}=eq.${id}`,
    }, (payload) => {
      if (payload.eventType === "DELETE") {
        messages = messages.filter((message) => message.id !== payload.old.id);
      } else {
        const message = payload.new;
        const index = messages.findIndex((item) => item.id === message.id);
        if (index === -1) messages.push(message);
        else messages[index] = message;
        messages.sort((left, right) => new Date(left.created_at) - new Date(right.created_at));
      }
      renderMessages();
    })
    .subscribe((status, error) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error("Message realtime subscription failed:", error?.message || status);
        setBanner("Live message updates are unavailable. Check that huddle_messages is enabled in Supabase Realtime.");
      } else if (status === "SUBSCRIBED") {
        setBanner("");
      }
    });
}

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function formatDay(value) {
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: date.getFullYear() === today.getFullYear() ? undefined : "numeric" }).format(date);
}

function renderMessages() {
  const search = el.messageSearch.value.trim().toLowerCase();
  const visibleMessages = messages.filter((message) => !search || message.body.toLowerCase().includes(search));
  el.messageList.replaceChildren();
  el.channelWelcome.hidden = messages.length > 0;
  el.messageEmpty.hidden = visibleMessages.length > 0 || messages.length === 0;
  let lastDay = "";
  for (const message of visibleMessages) {
    const day = new Date(message.created_at).toDateString();
    if (day !== lastDay) {
      const divider = document.createElement("div");
      divider.className = "date-divider";
      divider.textContent = formatDay(message.created_at);
      el.messageList.append(divider);
      lastDay = day;
    }
    el.messageList.append(createMessageNode(message));
  }
}

function createMessageNode(message) {
  const profile = profiles.get(message.author_id);
  const ownMessage = message.author_id === session.user.id;
  const article = document.createElement("article");
  article.className = "message";
  article.dataset.id = message.id;
  const avatar = document.createElement("span");
  avatar.className = "message-avatar";
  avatar.textContent = initials(ownMessage ? displayName(session.user) : profile?.display_name || profile?.username);
  const main = document.createElement("div");
  main.className = "message-main";
  const header = document.createElement("div");
  header.className = "message-header";
  const author = document.createElement("span");
  author.className = "message-author";
  author.textContent = ownMessage ? displayName(session.user) : profile?.display_name || profile?.username || "Lightning member";
  appendUserBadges(author, message.author_id);
  const time = document.createElement("time");
  time.className = "message-time";
  time.dateTime = message.created_at;
  time.textContent = formatTime(message.created_at);
  header.append(author, time);
  if (message.edited_at) {
    const edited = document.createElement("span");
    edited.className = "message-edited";
    edited.textContent = "(edited)";
    header.append(edited);
  }
  const body = document.createElement("p");
  body.className = "message-body";
  body.textContent = message.body;
  main.append(header, body);
  article.append(avatar, main);
  if (ownMessage) {
    const actions = document.createElement("div");
    actions.className = "message-actions";
    actions.append(
      actionButton("Edit", "edit-message", message.id),
      actionButton("Delete", "delete-message", message.id, "delete"),
    );
    article.append(actions);
  }
  return article;
}

async function sendMessage(event) {
  event.preventDefault();
  const body = el.messageInput.value.trim();
  if (!body) return;
  if (!currentChannel && !currentConversation) {
    showToast("Choose a channel or conversation first.", "error");
    return;
  }
  if (body.length > 2000) {
    showToast("Messages must be 2,000 characters or fewer.", "error");
    return;
  }
  setBusy(el.sendMessage, true);
  const target = currentChannel
    ? { channel_id: currentChannel.id, conversation_id: null }
    : { channel_id: null, conversation_id: currentConversation.id };
  const { error } = await supabase.from("huddle_messages").insert({
    ...target,
    author_id: session.user.id,
    body,
  });
  if (error) {
    showToast(`Message could not be sent: ${friendlyError(error)}`, "error");
  } else {
    el.messageInput.value = "";
    resizeComposer();
    el.characterCount.textContent = "0 / 2000";
  }
  setBusy(el.sendMessage, false);
}

function resizeComposer() {
  el.messageInput.style.height = "auto";
  el.messageInput.style.height = `${Math.min(el.messageInput.scrollHeight, 150)}px`;
}

function openEditDialog(messageId) {
  const message = messages.find((item) => item.id === messageId);
  if (!message || message.author_id !== session.user.id) return;
  editingMessageId = messageId;
  el.editMessage.value = message.body;
  setDialogError(el.editError, "");
  el.editDialog.showModal();
  el.editMessage.focus();
}

async function saveEdit(event) {
  event.preventDefault();
  const body = el.editMessage.value.trim();
  if (!body) {
    setDialogError(el.editError, "A message can't be empty.");
    return;
  }
  const button = $("#save-edit");
  setBusy(button, true, "Saving…");
  const { error } = await supabase.from("huddle_messages")
    .update({ body, edited_at: new Date().toISOString() })
    .eq("id", editingMessageId)
    .eq("author_id", session.user.id);
  if (error) setDialogError(el.editError, friendlyError(error));
  else el.editDialog.close();
  setBusy(button, false, "Saving…");
}

async function deleteMessage(messageId) {
  const message = messages.find((item) => item.id === messageId);
  if (!message || message.author_id !== session.user.id) return;
  if (!window.confirm("Delete this message? This can't be undone.")) return;
  const { error } = await supabase.from("huddle_messages")
    .delete()
    .eq("id", messageId)
    .eq("author_id", session.user.id);
  if (error) showToast(`Message could not be deleted: ${friendlyError(error)}`, "error");
}

async function startCall() {
  const target = currentChannel?.kind === "voice"
    ? { roomType: "channel", id: currentChannel.id, title: `#${currentChannel.name}` }
    : currentConversation
      ? { roomType: "conversation", id: currentConversation.id, title: conversationTitle(currentConversation) }
      : null;
  if (!target) {
    showToast("Join a voice channel or open a direct message to start a call.", "error");
    return;
  }
  if (livekitRoom || callStarting) return;
  const attempt = ++callAttempt;
  callStarting = true;
  el.startCall.disabled = true;
  el.callTitle.textContent = target.title;
  el.callGrid.replaceChildren();
  el.audioMounts.replaceChildren();
  el.callError.hidden = true;
  el.callDialog.showModal();
  el.callQuality.textContent = "Requesting a secure call connection…";
  try {
    const response = await fetch("/api/livekit-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ roomType: target.roomType, id: target.id }),
    });
    const tokenResponse = await response.json();
    if (attempt !== callAttempt) return;
    if (!response.ok) throw new Error(tokenResponse.error || "Could not join the call.");
    const livekitSdk = await import("livekit-client");
    RoomEvent = livekitSdk.RoomEvent;
    Track = livekitSdk.Track;
    const room = new livekitSdk.Room({ adaptiveStream: true, dynacast: true });
    livekitRoom = room;
    attachRoomEvents(room);
    await room.connect(tokenResponse.serverUrl, tokenResponse.token);
    if (attempt !== callAttempt) return;
    await room.localParticipant.setMicrophoneEnabled(true);
    if (attempt !== callAttempt) return;
    attachParticipant(room.localParticipant);
    for (const participant of room.remoteParticipants.values()) attachParticipant(participant);
    el.callQuality.textContent = "Connected securely";
    await refreshCallControls();
  } catch (error) {
    if (attempt !== callAttempt) return;
    console.error("Call connection failed:", error);
    el.callError.textContent = friendlyError(error);
    el.callError.hidden = false;
    el.callQuality.textContent = "Connection unavailable";
    if (livekitRoom) {
      await livekitRoom.disconnect();
      livekitRoom = null;
    }
  } finally {
    if (attempt === callAttempt) {
      callStarting = false;
      el.startCall.disabled = false;
    }
  }
}

function attachRoomEvents(room) {
  room
    .on(RoomEvent.TrackSubscribed, (track, publication, participant) => attachTrack(track, participant))
    .on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((element) => element.remove()))
    .on(RoomEvent.ParticipantConnected, (participant) => attachParticipant(participant))
    .on(RoomEvent.ParticipantDisconnected, (participant) => {
      $(`[data-identity="${CSS.escape(participant.identity)}"]`, el.callGrid)?.remove();
    })
    .on(RoomEvent.LocalTrackPublished, (publication) => {
      if (publication.track?.kind === Track.Kind.Video) attachTrack(publication.track, room.localParticipant);
      refreshCallControls();
    })
    .on(RoomEvent.LocalTrackUnpublished, (publication) => {
      publication.track?.detach().forEach((element) => element.remove());
      refreshCallControls();
    })
    .on(RoomEvent.ActiveSpeakersChanged, (participants) => {
      $$(".call-tile", el.callGrid).forEach((tile) => tile.classList.remove("is-speaking"));
      for (const participant of participants) {
        $(`[data-identity="${CSS.escape(participant.identity)}"]`, el.callGrid)?.classList.add("is-speaking");
      }
    })
    .on(RoomEvent.Disconnected, () => {
      if (livekitRoom !== room) return;
      livekitRoom = null;
      el.callGrid.replaceChildren();
      if (el.callDialog.open) el.callDialog.close();
      showToast("You left the call.");
    });
}

function ensureCallTile(participant) {
  const identity = participant.identity;
  let tile = $(`[data-identity="${CSS.escape(identity)}"]`, el.callGrid);
  if (tile) return tile;
  tile = document.createElement("div");
  tile.className = "call-tile is-audio";
  tile.dataset.identity = identity;
  const avatar = document.createElement("span");
  avatar.className = "call-tile-avatar";
  avatar.textContent = initials(participant.name || identity);
  const name = document.createElement("span");
  name.className = "call-tile-name";
  name.textContent = participant.name || identity;
  tile.append(avatar, name);
  el.callGrid.append(tile);
  return tile;
}

function attachParticipant(participant) {
  ensureCallTile(participant);
  for (const publication of participant.trackPublications.values()) {
    if (publication.track && publication.isSubscribed
      && !(participant === livekitRoom?.localParticipant && publication.kind === Track.Kind.Audio)) {
      attachTrack(publication.track, participant);
    }
  }
}

function attachTrack(track, participant) {
  const tile = ensureCallTile(participant);
  const element = track.attach();
  if (track.kind === Track.Kind.Audio) {
    el.audioMounts.append(element);
    return;
  }
  element.autoplay = true;
  element.playsInline = true;
  tile.classList.remove("is-audio");
  const oldVideo = $("video", tile);
  if (oldVideo) oldVideo.remove();
  tile.prepend(element);
}

async function refreshCallControls() {
  if (!livekitRoom) return;
  const local = livekitRoom.localParticipant;
  const micEnabled = local.isMicrophoneEnabled;
  const cameraEnabled = local.isCameraEnabled;
  const screenEnabled = local.isScreenShareEnabled;
  el.toggleMic.querySelector("span:last-child").textContent = micEnabled ? "Mute" : "Unmute";
  el.toggleCamera.querySelector("span:last-child").textContent = cameraEnabled ? "Camera off" : "Camera on";
  el.shareScreen.querySelector("span:last-child").textContent = screenEnabled ? "Stop sharing" : "Share screen";
  el.toggleMic.classList.toggle("is-active", micEnabled);
  el.toggleCamera.classList.toggle("is-active", cameraEnabled);
  el.shareScreen.classList.toggle("is-active", screenEnabled);
}

async function toggleMicrophone() {
  if (!livekitRoom) return;
  try {
    await livekitRoom.localParticipant.setMicrophoneEnabled(!livekitRoom.localParticipant.isMicrophoneEnabled);
    await refreshCallControls();
  } catch (error) {
    el.callError.textContent = `Microphone unavailable: ${friendlyError(error)}`;
    el.callError.hidden = false;
  }
}

async function toggleCamera() {
  if (!livekitRoom) return;
  try {
    await livekitRoom.localParticipant.setCameraEnabled(!livekitRoom.localParticipant.isCameraEnabled);
    await refreshCallControls();
  } catch (error) {
    el.callError.textContent = `Camera unavailable: ${friendlyError(error)}`;
    el.callError.hidden = false;
  }
}

async function toggleScreenShare() {
  if (!livekitRoom) return;
  try {
    await livekitRoom.localParticipant.setScreenShareEnabled(!livekitRoom.localParticipant.isScreenShareEnabled);
    await refreshCallControls();
  } catch (error) {
    el.callError.textContent = `Screen sharing unavailable: ${friendlyError(error)}`;
    el.callError.hidden = false;
  }
}

async function leaveCall() {
  callAttempt += 1;
  callStarting = false;
  el.startCall.disabled = false;
  if (!livekitRoom) {
    if (el.callDialog.open) el.callDialog.close();
    return;
  }
  const room = livekitRoom;
  livekitRoom = null;
  try {
    await room.disconnect();
  } finally {
    el.callGrid.replaceChildren();
    el.audioMounts.replaceChildren();
    if (el.callDialog.open) el.callDialog.close();
    showToast("You left the call.");
  }
}

function bindEvents() {
  el.authForm.addEventListener("submit", submitAuth);
  el.loginTab.addEventListener("click", () => setAuthMode("login"));
  el.signupTab.addEventListener("click", () => setAuthMode("signup"));
  el.authSwitch.addEventListener("click", () => setAuthMode(authMode === "signup" ? "login" : "signup"));
  el.forgotPassword.addEventListener("click", () => setAuthMode("forgot"));
  el.backToLogin.addEventListener("click", () => setAuthMode("login"));
  el.googleAuth.addEventListener("click", startGoogleAuth);
  el.signOut.addEventListener("click", signOut);
  el.dashboardSignOut.addEventListener("click", signOut);
  el.friendsButton.addEventListener("click", showFriends);
  el.railFriendsButton.addEventListener("click", showFriends);
  el.exploreButton.addEventListener("click", showExplore);
  el.joinInviteButton.addEventListener("click", () => el.joinDialog.showModal());
  el.ownerButton.addEventListener("click", showOwnerConsole);
  el.base44ImportButton.addEventListener("click", () => {
    el.base44ImportMessage.hidden = true;
    el.base44ImportDialog.showModal();
  });
  el.base44ImportForm.addEventListener("submit", importBase44Archive);
  $("#home-button").addEventListener("click", showDashboard);
  el.dashboardCreateButton.addEventListener("click", () => el.serverDialog.showModal());
  el.dashboardNetworkList.addEventListener("click", (event) => {
    const card = event.target.closest("[data-server-id]");
    const server = servers.find((item) => item.id === card?.dataset.serverId);
    if (server) selectServer(server);
  });
  el.channelSearch.addEventListener("input", filterChannels);
  el.emptyExploreButton.addEventListener("click", showExplore);
  el.exploreSearch.addEventListener("input", renderPublicServers);
  el.exploreList.addEventListener("click", (event) => {
    const button = event.target.closest('[data-action="join-public-network"]');
    if (button) joinPublicNetwork(button.dataset.id, button);
  });
  el.ownerRefresh.addEventListener("click", async () => {
    await Promise.all([loadOwnerUsers(true), loadOwnerServers()]);
  });
  el.ownerUserSearch.addEventListener("input", renderOwnerUsers);
  el.ownerLoadMore.addEventListener("click", () => loadOwnerUsers());
  el.ownerUserList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-owner-action]");
    if (button) handleOwnerAction(button);
  });
  el.ownerServerList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-owner-action]");
    if (button) handleOwnerAction(button);
  });
  $("#create-server").addEventListener("click", () => el.serverDialog.showModal());
  $("#empty-create-server").addEventListener("click", () => el.serverDialog.showModal());
  $("#join-server").addEventListener("click", showExplore);
  $("#new-channel").addEventListener("click", () => {
    setDialogError(el.channelError, "");
    el.channelDialog.showModal();
  });
  $("#invite-members").addEventListener("click", openInviteDialog);
  $("#new-group-dm").addEventListener("click", openGroupDialog);
  $("#mobile-menu").addEventListener("click", toggleSidebar);
  el.sidebarBackdrop.addEventListener("click", closeSidebar);
  el.authForm.addEventListener("input", () => {
    if (!el.authNotice.hidden && el.authNotice.classList.contains("notice-error")) setNotice("");
  });
  el.serverForm.addEventListener("submit", createServer);
  el.joinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setDialogError(el.joinError, "");
    const button = $("#join-server-button");
    setBusy(button, true, "Joining…");
    try {
      await joinServerByInvite(el.inviteCode.value);
      el.joinDialog.close();
      el.joinForm.reset();
      showToast("You joined the server.");
    } catch (error) {
      setDialogError(el.joinError, friendlyError(error));
    } finally {
      setBusy(button, false, "Joining…");
    }
  });
  el.channelForm.addEventListener("submit", createChannel);
  el.groupForm.addEventListener("submit", createGroupMessage);
  el.addFriendForm.addEventListener("submit", addFriend);
  el.friendList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button) handleFriendAction(button.dataset.action, button.dataset.id);
  });
  el.pendingList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button) handleFriendAction(button.dataset.action, button.dataset.id);
  });
  $$(".friend-tab").forEach((button) => button.addEventListener("click", () => {
    activeFriendTab = button.dataset.friendTab;
    $$(".friend-tab").forEach((tab) => tab.classList.toggle("is-active", tab === button));
    renderFriends();
  }));
  el.messageForm.addEventListener("submit", sendMessage);
  el.messageInput.addEventListener("input", () => {
    resizeComposer();
    el.characterCount.textContent = `${el.messageInput.value.length} / 2000`;
  });
  el.messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      el.messageForm.requestSubmit();
    }
  });
  el.messageSearch.addEventListener("input", renderMessages);
  el.messageList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    if (button.dataset.action === "edit-message") openEditDialog(button.dataset.id);
    if (button.dataset.action === "delete-message") deleteMessage(button.dataset.id);
  });
  el.editForm.addEventListener("submit", saveEdit);
  $("#start-call").addEventListener("click", startCall);
  el.toggleMic.addEventListener("click", toggleMicrophone);
  el.toggleCamera.addEventListener("click", toggleCamera);
  el.shareScreen.addEventListener("click", toggleScreenShare);
  el.leaveCall.addEventListener("click", leaveCall);
  $("#copy-invite").addEventListener("click", copyInvite);
  $$("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
  $$("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => {
    if (event.target !== dialog || dialog === el.callDialog) return;
    dialog.close();
  }));
  el.callDialog.addEventListener("click", (event) => {
    if (event.target === el.callDialog) leaveCall();
  });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      if (!el.chatView.hidden) {
        event.preventDefault();
        el.messageSearch.focus();
      }
    }
  });
  window.addEventListener("offline", () => setBanner("You’re offline. Lightning will reconnect when your connection returns."));
  window.addEventListener("online", () => {
    setBanner("");
    showToast("You’re back online.");
  });
  el.callDialog.addEventListener("cancel", () => {
    if (livekitRoom) leaveCall();
  });
}

bindEvents();
initialize();
