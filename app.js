/**
 * ============================================================================
 * PULSEFORM - SECURED FIREBASE AUTHENTICATION & REALTIME DATABASE ENGINE
 * ============================================================================
 * 
 * 100% Client-side application demonstrating:
 * 1. Firebase Authentication (Email/Password Login & Register)
 * 2. Auth State Observer (onAuthStateChanged)
 * 3. User-Isolated Database Paths (users/${USER_UID}/submissions)
 * 4. Database operations using push() and set()
 * 5. Firebase Security Rules matching auth.uid === $uid
 */

// --- 1. FIREBASE SDK MODULE IMPORTS ---
// Import core Firebase App initializer
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";

// Import Firebase Authentication functions
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

// Import Firebase Realtime Database functions
import { 
  getDatabase, 
  ref, 
  push, 
  set, 
  onValue, 
  remove 
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-database.js";


// --- 2. FIREBASE CONFIGURATION ---
// Configuration details pointing to your Firebase project "first-d40bb"
const firebaseConfig = {
  apiKey: "AIzaSyCfEunWyPDFXOzjzI_mjG3evdYtxe5oJEU",
  authDomain: "first-d40bb.firebaseapp.com",
  databaseURL: "https://first-d40bb-default-rtdb.firebaseio.com",
  projectId: "first-d40bb",
  storageBucket: "first-d40bb.firebasestorage.app",
  messagingSenderId: "586266113659",
  appId: "1:586266113659:web:25e76f56892d88569594de",
  measurementId: "G-VVM19RHS71"
};

// Initialize Firebase App instance
const app = initializeApp(firebaseConfig);

/**
 * Firebase Auth Instance
 * getAuth(app) creates an authentication service instance.
 */
const auth = getAuth(app);

/**
 * Firebase Realtime Database Instance
 * getDatabase(app) connects to your Realtime Database URL.
 */
const db = getDatabase(app);


// --- 3. STATE & DOM ELEMENTS ---
let currentUser = null; // Stores the currently logged-in Firebase user object
let userSubmissions = []; // Stores submissions retrieved for current user
let isSignUpMode = false; // Toggle state for Auth card (Sign In vs Create Account)

const elements = {
  // Theme & Global Header
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  userBadge: document.getElementById('userBadge'),
  userEmailSpan: document.getElementById('userEmailSpan'),
  logoutBtn: document.getElementById('logoutBtn'),
  authLoading: document.getElementById('authLoading'),

  // Auth Section
  authCard: document.getElementById('authCard'),
  authTitle: document.getElementById('authTitle'),
  authSubtitle: document.getElementById('authSubtitle'),
  authForm: document.getElementById('authForm'),
  authEmail: document.getElementById('authEmail'),
  authPassword: document.getElementById('authPassword'),
  authErrorBanner: document.getElementById('authErrorBanner'),
  authErrorMsg: document.getElementById('authErrorMsg'),
  authSubmitBtn: document.getElementById('authSubmitBtn'),
  authSpinner: document.getElementById('authSpinner'),
  authBtnIcon: document.getElementById('authBtnIcon'),
  authBtnText: document.getElementById('authBtnText'),
  authToggleText: document.getElementById('authToggleText'),
  authToggleBtn: document.getElementById('authToggleBtn'),

  // Main App Section
  mainAppSection: document.getElementById('mainAppSection'),
  userUidBadge: document.getElementById('userUidBadge'),

  // Tabs
  tabContact: document.getElementById('tabContact'),
  tabAdmin: document.getElementById('tabAdmin'),
  contactTab: document.getElementById('contactTab'),
  adminTab: document.getElementById('adminTab'),
  submissionBadge: document.getElementById('submissionBadge'),

  // Form Fields
  contactForm: document.getElementById('contactForm'),
  nameInput: document.getElementById('name'),
  emailInput: document.getElementById('email'),
  phoneInput: document.getElementById('phone'),
  messageInput: document.getElementById('messageText'),
  charCounter: document.getElementById('charCounter'),
  submitBtn: document.getElementById('submitBtn'),
  btnSpinner: document.getElementById('btnSpinner'),
  btnIcon: document.getElementById('btnIcon'),
  btnText: document.getElementById('btnText'),
  resetBtn: document.getElementById('resetBtn'),

  // Form Groups
  nameGroup: document.getElementById('nameGroup'),
  emailGroup: document.getElementById('emailGroup'),
  phoneGroup: document.getElementById('phoneGroup'),
  messageGroup: document.getElementById('messageGroup'),

  // Submissions List
  submissionsList: document.getElementById('submissionsList'),
  searchInput: document.getElementById('searchInput'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),

  // Toast Container
  toastContainer: document.getElementById('toastContainer')
};


// --- 4. SESSION MANAGEMENT (onAuthStateChanged) ---
/**
 * onAuthStateChanged(auth, callback)
 * ---------------------------------
 * Firebase automatically persists user login sessions across page reloads.
 * This listener fires whenever authentication state changes:
 * - When user logs in
 * - When user logs out
 * - On initial page load if user has a stored session token
 */
onAuthStateChanged(auth, (user) => {
  // Hide initial loading spinner
  elements.authLoading.style.display = 'none';

  if (user) {
    // --- USER IS LOGGED IN ---
    currentUser = user;
    console.log("Logged in user UID:", user.uid, "| Email:", user.email);

    // 1. Show header badge with user email and logout button
    elements.userEmailSpan.textContent = user.email;
    elements.userBadge.style.display = 'flex';
    elements.logoutBtn.style.display = 'flex';

    // 2. Hide Auth Card and show Main App Section
    elements.authCard.style.display = 'none';
    elements.mainAppSection.style.display = 'block';

    // 3. Display current User's UID in the header text
    elements.userUidBadge.textContent = user.uid;

    // Pre-fill email field in contact form with logged-in user's email
    elements.emailInput.value = user.email;
    validateField(elements.emailGroup, elements.emailInput, validators.email);

    // 4. Start listening to this specific user's private database path:
    // Path: users/USER_UID/submissions
    attachUserSubmissionsListener(user.uid);

    showToast(`Welcome back, ${user.email}`, 'info');

  } else {
    // --- USER IS LOGGED OUT ---
    currentUser = null;
    userSubmissions = [];

    // 1. Hide header badge & logout button
    elements.userBadge.style.display = 'none';
    elements.logoutBtn.style.display = 'none';

    // 2. Show Auth Card and hide Main App Section
    elements.authCard.style.display = 'block';
    elements.mainAppSection.style.display = 'none';

    // 3. Reset forms & feed list
    resetAuthForm();
    resetForm();
    elements.submissionsList.innerHTML = '';
  }
});


// --- 5. AUTHENTICATION HANDLERS ---

/**
 * Handle Login & Registration Form Submission
 */
elements.authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAuthError();

  const email = elements.authEmail.value.trim();
  const password = elements.authPassword.value;

  if (!email || !password) {
    showAuthError('Please fill in both Email and Password.');
    return;
  }

  if (password.length < 6) {
    showAuthError('Password must be at least 6 characters long.');
    return;
  }

  setAuthLoading(true);

  try {
    if (isSignUpMode) {
      // --- CREATE NEW USER ---
      // createUserWithEmailAndPassword registers a new account in Firebase Auth
      await createUserWithEmailAndPassword(auth, email, password);
      showToast('Account created successfully!', 'success');
    } else {
      // --- LOG IN EXISTING USER ---
      // signInWithEmailAndPassword authenticates an existing user
      await signInWithEmailAndPassword(auth, email, password);
      showToast('Logged in successfully!', 'success');
    }

  } catch (error) {
    console.error("Auth Error Code:", error.code, "| Message:", error.message);
    
    // User-friendly error messages for common Firebase Auth codes
    let friendlyMsg = 'Authentication failed. Please check your credentials.';
    if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
      friendlyMsg = 'Invalid email or password.';
    } else if (error.code === 'auth/email-already-in-use') {
      friendlyMsg = 'An account with this email already exists. Try logging in instead.';
    } else if (error.code === 'auth/weak-password') {
      friendlyMsg = 'Password is too weak. Please use at least 6 characters.';
    } else if (error.code === 'auth/invalid-email') {
      friendlyMsg = 'Invalid email address format.';
    }

    showAuthError(friendlyMsg);
  } finally {
    setAuthLoading(false);
  }
});

/**
 * Handle Logout Button Click
 */
elements.logoutBtn.addEventListener('click', async () => {
  try {
    // signOut(auth) terminates the current session
    await signOut(auth);
    showToast('Signed out successfully.', 'info');
  } catch (error) {
    console.error("Logout error:", error);
    showToast('Failed to sign out.', 'error');
  }
});

/**
 * Toggle Auth Card between "Sign In" and "Create Account"
 */
elements.authToggleBtn.addEventListener('click', () => {
  isSignUpMode = !isSignUpMode;
  hideAuthError();

  if (isSignUpMode) {
    elements.authTitle.textContent = 'Create an Account';
    elements.authSubtitle.textContent = 'Sign up with email & password to access your secure form.';
    elements.authBtnText.textContent = 'Create Account';
    elements.authBtnIcon.className = 'fa-solid fa-user-plus btn-icon';
    elements.authToggleText.textContent = 'Already have an account?';
    elements.authToggleBtn.textContent = 'Sign In';
  } else {
    elements.authTitle.textContent = 'Account Login';
    elements.authSubtitle.textContent = 'Log in with email & password to access your private form & submissions.';
    elements.authBtnText.textContent = 'Sign In';
    elements.authBtnIcon.className = 'fa-solid fa-right-to-bracket btn-icon';
    elements.authToggleText.textContent = "Don't have an account?";
    elements.authToggleBtn.textContent = 'Create an Account';
  }
});

function setAuthLoading(isLoading) {
  if (isLoading) {
    elements.authSubmitBtn.disabled = true;
    elements.authSpinner.style.display = 'inline-block';
    elements.authBtnIcon.style.display = 'none';
  } else {
    elements.authSubmitBtn.disabled = false;
    elements.authSpinner.style.display = 'none';
    elements.authBtnIcon.style.display = 'inline-block';
  }
}

function showAuthError(msg) {
  elements.authErrorMsg.textContent = msg;
  elements.authErrorBanner.style.display = 'flex';
}

function hideAuthError() {
  elements.authErrorBanner.style.display = 'none';
}

function resetAuthForm() {
  elements.authForm.reset();
  hideAuthError();
}


// --- 6. DATABASE WRITES (Per-User Path Requirement) ---

/**
 * Handle Contact Form Submission
 * Stores submissions under: users / USER_UID / submissions / AUTO_ID
 */
elements.contactForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  // Ensure user is authenticated
  if (!auth.currentUser) {
    showToast('You must be logged in to submit a form.', 'error');
    return;
  }

  if (!validateAllFields()) {
    showToast('Please fix the validation errors before submitting.', 'error');
    return;
  }

  /**
   * AUTHENTICATED USER UID
   * auth.currentUser.uid provides the authenticated user's unique Firebase ID.
   */
  const userUid = auth.currentUser.uid;

  // Prepare submission data object
  const submissionData = {
    name: elements.nameInput.value.trim(),
    email: elements.emailInput.value.trim(),
    phone: elements.phoneInput.value.trim(),
    message: elements.messageInput.value.trim(),
    userId: userUid, // Attach authenticated user's UID
    createdAt: new Date().toISOString()
  };

  setSubmitLoadingState(true);

  try {
    /**
     * DATABASE PATH REFERENCE
     * Creates a reference to: users/<USER_UID>/submissions
     */
    const userSubmissionsRef = ref(db, `users/${userUid}/submissions`);

    /**
     * push(ref)
     * Generates a unique, time-ordered key (AUTO_GENERATED_ID) under the path.
     */
    const newSubmissionRef = push(userSubmissionsRef);

    /**
     * set(newSubmissionRef, data)
     * Writes the submission object into the generated location.
     * Enforced by Firebase Security Rules: auth.uid === $uid
     */
    await set(newSubmissionRef, submissionData);

    showToast('Form submitted successfully to your secure Firebase path!', 'success');
    resetForm();

    // Re-fill email field with logged in user's email
    elements.emailInput.value = auth.currentUser.email;

  } catch (error) {
    console.error("Database Write Error:", error);
    showToast(`Firebase Database Write Error: ${error.message}`, 'error');
  } finally {
    setSubmitLoadingState(false);
  }
});


// --- 7. REALTIME DATABASE LISTENER (User Isolated) ---

/**
 * Listens to Realtime Database at: users / USER_UID / submissions
 * Firebase Security Rules enforce that an authenticated user can ONLY read
 * their own UID node ($uid === auth.uid).
 */
function attachUserSubmissionsListener(userUid) {
  const userSubmissionsRef = ref(db, `users/${userUid}/submissions`);

  // onValue listens for real-time changes at this path
  onValue(userSubmissionsRef, (snapshot) => {
    const data = snapshot.val();
    userSubmissions = [];

    if (data) {
      Object.keys(data).forEach((key) => {
        userSubmissions.push({
          id: key,
          ...data[key]
        });
      });
    }

    renderSubmissionsFeed();

  }, (error) => {
    console.error("Database Read Error (Security Rules Blocked):", error);
    showToast('Security Rules Error: Permission Denied for this path.', 'error');
  });
}

/**
 * Render the user's private submissions list
 */
function renderSubmissionsFeed() {
  const searchTerm = elements.searchInput.value.toLowerCase().trim();

  let filtered = userSubmissions.filter(item => {
    return (item.name && item.name.toLowerCase().includes(searchTerm)) ||
           (item.message && item.message.toLowerCase().includes(searchTerm));
  });

  // Sort newest first
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  elements.submissionBadge.textContent = userSubmissions.length;
  elements.submissionsList.innerHTML = '';

  if (filtered.length === 0) {
    elements.submissionsList.innerHTML = `
      <div class="empty-state">
        <i class="fa-regular fa-folder-open empty-icon"></i>
        <h3>No Submissions Found</h3>
        <p>Submissions created by your account will appear here under <code>users/${currentUser ? currentUser.uid : 'UID'}/submissions</code>.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(item => {
    const card = document.createElement('div');
    card.className = 'submission-item';

    card.innerHTML = `
      <div class="submission-top">
        <strong>${escapeHtml(item.name)}</strong>
        <span class="submission-time">${new Date(item.createdAt).toLocaleString()}</span>
      </div>
      <div class="submission-message">
        ${escapeHtml(item.message)}
      </div>
      <div style="font-size: 11px; color: var(--text-dim); margin-top: 4px;">
        <i class="fa-solid fa-phone"></i> ${escapeHtml(item.phone)} • <i class="fa-regular fa-envelope"></i> ${escapeHtml(item.email)}
      </div>
    `;

    elements.submissionsList.appendChild(card);
  });
}


// --- 8. INPUT VALIDATORS & FORM HELPERS ---
const validators = {
  name: (val) => val.trim().length >= 2,
  email: (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim()),
  phone: (val) => val.replace(/\D/g, '').length >= 7,
  message: (val) => val.trim().length >= 10
};

function setupRealtimeValidation() {
  elements.nameInput.addEventListener('input', () => validateField(elements.nameGroup, elements.nameInput, validators.name));
  elements.emailInput.addEventListener('input', () => validateField(elements.emailGroup, elements.emailInput, validators.email));
  elements.phoneInput.addEventListener('input', () => validateField(elements.phoneGroup, elements.phoneInput, validators.phone));
  elements.messageInput.addEventListener('input', () => {
    elements.charCounter.textContent = `${elements.messageInput.value.length} / 500`;
    validateField(elements.messageGroup, elements.messageInput, validators.message);
  });
}

function validateField(group, input, validator) {
  const value = input.value;
  if (value.length === 0) {
    group.classList.remove('is-valid', 'is-invalid');
    return false;
  }
  const isValid = validator(value);
  group.classList.toggle('is-valid', isValid);
  group.classList.toggle('is-invalid', !isValid);
  return isValid;
}

function validateAllFields() {
  const isNameValid = validateField(elements.nameGroup, elements.nameInput, validators.name);
  const isEmailValid = validateField(elements.emailGroup, elements.emailInput, validators.email);
  const isPhoneValid = validateField(elements.phoneGroup, elements.phoneInput, validators.phone);
  const isMessageValid = validateField(elements.messageGroup, elements.messageInput, validators.message);
  return isNameValid && isEmailValid && isPhoneValid && isMessageValid;
}

function setSubmitLoadingState(isLoading) {
  if (isLoading) {
    elements.submitBtn.classList.add('submitting');
    elements.btnText.textContent = 'Submitting...';
  } else {
    elements.submitBtn.classList.remove('submitting');
    elements.btnText.textContent = 'Submit Message';
  }
}

function resetForm() {
  elements.contactForm.reset();
  elements.charCounter.textContent = '0 / 500';
  [elements.nameGroup, elements.emailGroup, elements.phoneGroup, elements.messageGroup].forEach(g => {
    g.classList.remove('is-valid', 'is-invalid');
  });
}


// --- 9. THEME & TABS & CSV EXPORT ---
function initTheme() {
  const savedTheme = localStorage.getItem('pulseform_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('pulseform_theme', newTheme);
}

function switchTab(targetTabId) {
  [elements.tabContact, elements.tabAdmin].forEach(tab => {
    const isTarget = tab.getAttribute('data-tab') === targetTabId;
    tab.classList.toggle('active', isTarget);
  });
  [elements.contactTab, elements.adminTab].forEach(panel => {
    panel.classList.toggle('active', panel.id === targetTabId);
  });
}

function exportToCSV() {
  if (userSubmissions.length === 0) {
    showToast('No submissions available to export.', 'error');
    return;
  }
  const headers = ['ID', 'Name', 'Email', 'Phone', 'Message', 'CreatedAt'];
  const rows = userSubmissions.map(item => [
    `"${item.id || ''}"`,
    `"${(item.name || '').replace(/"/g, '""')}"`,
    `"${(item.email || '').replace(/"/g, '""')}"`,
    `"${(item.phone || '').replace(/"/g, '""')}"`,
    `"${(item.message || '').replace(/"/g, '""')}"`,
    `"${item.createdAt || ''}"`
  ]);

  const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
  const link = document.createElement('a');
  link.setAttribute('href', encodeURI(csvContent));
  link.setAttribute('download', `My_Submissions_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('CSV downloaded!', 'success');
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const iconClass = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-info');
  toast.innerHTML = `<i class="fa-solid ${iconClass}"></i><span>${escapeHtml(message)}</span>`;
  elements.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

// Initial Listeners Setup
elements.themeToggleBtn.addEventListener('click', toggleTheme);
elements.tabContact.addEventListener('click', () => switchTab('contactTab'));
elements.tabAdmin.addEventListener('click', () => switchTab('adminTab'));
elements.searchInput.addEventListener('input', renderSubmissionsFeed);
elements.exportCsvBtn.addEventListener('click', exportToCSV);
setupRealtimeValidation();
initTheme();
