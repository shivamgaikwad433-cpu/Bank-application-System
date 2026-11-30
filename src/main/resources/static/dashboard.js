(function () {
  'use strict';

  var API_ROOT = '/bank-api';
  var state = { token: '', customers: [], customer: null, accounts: [], transactions: [], selectedAccount: null };
  var $ = function (selector) { return document.querySelector(selector); };
  var $$ = function (selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); };
  var money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function api(path, options) {
    options = options || {};
    options.headers = options.headers || {};
    options.headers.Authorization = 'Basic ' + state.token;
    if (options.body && !options.headers['Content-Type']) options.headers['Content-Type'] = 'application/json';
    return fetch(API_ROOT + path, options).then(function (response) {
      return response.text().then(function (body) {
        var parsed = body;
        try { parsed = body ? JSON.parse(body) : null; } catch (ignore) { /* Keep plain text responses. */ }
        if (!response.ok) {
          var error = new Error(typeof parsed === 'string' ? parsed : (parsed && parsed.message) || 'Request failed (' + response.status + ').');
          error.status = response.status;
          throw error;
        }
        return parsed;
      });
    });
  }

  function formatMoney(value) { return money.format(Number(value) || 0); }
  function accountName(account) { return (account.accountType || 'Bank') + ' account'; }
  function maskedAccount(number) {
    var digits = String(number == null ? '' : number);
    return '•••• ' + digits.slice(-4);
  }
  function initials(customer) {
    return ((customer && customer.firstName ? customer.firstName.charAt(0) : 'H') +
      (customer && customer.lastName ? customer.lastName.charAt(0) : 'B')).toUpperCase();
  }
  function showToast(message) {
    var toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(function () { toast.classList.remove('show'); }, 3400);
  }
  function setMessage(selector, message) { $(selector).textContent = message || ''; }
  function showLogin(message) {
    state.token = '';
    state.customers = [];
    state.customer = null;
    state.accounts = [];
    state.transactions = [];
    $('#login-screen').classList.remove('hidden');
    $('#app-shell').classList.add('hidden');
    $('#login-password').value = '';
    setMessage('#login-message', message || '');
  }

  function setupDashboard() {
    $('#login-screen').classList.add('hidden');
    $('#app-shell').classList.remove('hidden');
    var now = new Date();
    $('#date-label').textContent = now.toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase();
    $('#customer-select').innerHTML = state.customers.map(function (customer) {
      return '<option value="' + escapeHtml(customer.customerNumber) + '">' + escapeHtml(customer.firstName + ' ' + customer.lastName) + ' · ' + escapeHtml(customer.customerNumber) + '</option>';
    }).join('');
    if (state.customers.length) {
      var preferred = state.customer && state.customer.customerNumber;
      var selected = state.customers.find(function (customer) { return customer.customerNumber === preferred; }) || state.customers[0];
      $('#customer-select').value = selected.customerNumber;
      loadCustomer(selected.customerNumber);
    } else {
      renderEmptyCustomer();
      $('#customer-dialog').showModal();
    }
  }

  function renderEmptyCustomer() {
    state.customer = null;
    state.accounts = [];
    state.transactions = [];
    $('#welcome-name').textContent = 'there';
    $('#top-name').textContent = 'New client';
    $('#top-avatar').textContent = 'HB';
    $('#account-list').innerHTML = '<div class="empty-account"><span class="empty-account-icon">◈</span><strong>No client profile yet</strong><small>Create a profile to get started.</small></div>';
    $('#activity-body').innerHTML = '<tr><td colspan="4" class="empty-state">Create a client profile to see account activity.</td></tr>';
    $('#total-balance').textContent = formatMoney(0);
    $('#account-count').textContent = '0 accounts';
    $('#metric-accounts').textContent = '0';
    $('#metric-in').textContent = formatMoney(0);
    $('#metric-out').textContent = formatMoney(0);
    $('#focus-account-name').textContent = 'No account selected';
    $('#focus-balance').textContent = formatMoney(0);
    $('#focus-account-number').textContent = 'Create a client profile first';
  }

  function loadCustomer(customerNumber) {
    var selected = state.customers.find(function (customer) { return String(customer.customerNumber) === String(customerNumber); });
    if (!selected) return;
    state.customer = selected;
    state.selectedAccount = null;
    $('#welcome-name').textContent = selected.firstName || 'there';
    $('#top-name').textContent = [selected.firstName, selected.lastName].filter(Boolean).join(' ') || 'Harbor client';
    $('#top-avatar').textContent = initials(selected);
    $('#metric-status').textContent = selected.status || 'Active';
    api('/customers/' + encodeURIComponent(customerNumber) + '/accounts').then(function (accounts) {
      state.accounts = Array.isArray(accounts) ? accounts : [];
      if (!state.accounts.length) {
        state.transactions = [];
        renderDashboard();
        return;
      }
      var calls = state.accounts.map(function (account) {
        return api('/accounts/transactions/' + encodeURIComponent(account.accountNumber)).then(function (transactions) {
          return Array.isArray(transactions) ? transactions : [];
        }).catch(function () { return []; });
      });
      return Promise.all(calls).then(function (lists) {
        state.transactions = [].concat.apply([], lists).sort(function (a, b) {
          return new Date(b.txDateTime || 0).getTime() - new Date(a.txDateTime || 0).getTime();
        });
        renderDashboard();
      });
    }).catch(function (error) {
      if (error.status === 401) return showLogin('Your session expired. Please sign in again.');
      showToast('Could not load this customer’s accounts. ' + error.message);
    });
  }

  function renderDashboard() {
    var total = state.accounts.reduce(function (sum, account) { return sum + (Number(account.accountBalance) || 0); }, 0);
    $('#total-balance').textContent = formatMoney(total);
    $('#account-count').textContent = state.accounts.length + (state.accounts.length === 1 ? ' account' : ' accounts');
    $('#metric-accounts').textContent = String(state.accounts.length);
    var income = state.transactions.filter(function (tx) { return String(tx.txType || '').toUpperCase() === 'CREDIT'; }).reduce(function (sum, tx) { return sum + (Number(tx.txAmount) || 0); }, 0);
    var outcome = state.transactions.filter(function (tx) { return String(tx.txType || '').toUpperCase() === 'DEBIT'; }).reduce(function (sum, tx) { return sum + (Number(tx.txAmount) || 0); }, 0);
    $('#metric-in').textContent = formatMoney(income);
    $('#metric-out').textContent = formatMoney(outcome);
    if (!state.selectedAccount || !state.accounts.some(function (account) { return account.accountNumber === state.selectedAccount.accountNumber; })) {
      state.selectedAccount = state.accounts[0] || null;
    }
    renderFocusAccount();
    renderAccountList();
    renderTransactions();
    renderTransferAccounts();
  }

  function renderFocusAccount() {
    var account = state.selectedAccount;
    if (!account) {
      $('#focus-account-name').textContent = 'Choose an account';
      $('#focus-balance').textContent = formatMoney(0);
      $('#focus-account-number').textContent = state.customer ? 'Open an account to get started' : 'Create a client profile first';
      return;
    }
    $('#focus-account-name').textContent = accountName(account);
    $('#focus-balance').textContent = formatMoney(account.accountBalance);
    $('#focus-account-number').textContent = maskedAccount(account.accountNumber) + ' · ' + (account.accountStatus || 'Active');
  }

  function renderAccountList() {
    var list = $('#account-list');
    if (!state.accounts.length) {
      list.innerHTML = '<div class="empty-account"><span class="empty-account-icon">◈</span><strong>No accounts to show yet</strong><small>Open your first account to begin.</small></div>';
      return;
    }
    list.innerHTML = state.accounts.map(function (account) {
      var selected = state.selectedAccount && state.selectedAccount.accountNumber === account.accountNumber;
      return '<button class="account-item' + (selected ? ' selected' : '') + '" data-account-number="' + escapeHtml(account.accountNumber) + '">' +
        '<span class="account-item-mark">◈</span><span class="account-item-copy"><strong>' + escapeHtml(accountName(account)) + '</strong><small>' + escapeHtml(maskedAccount(account.accountNumber)) + ' · ' + escapeHtml(account.accountStatus || 'Active') + '</small></span>' +
        '<span class="account-item-balance">' + escapeHtml(formatMoney(account.accountBalance)) + '</span></button>';
    }).join('');
    $$('.account-item').forEach(function (button) {
      button.addEventListener('click', function () {
        state.selectedAccount = state.accounts.find(function (account) { return String(account.accountNumber) === button.dataset.accountNumber; });
        renderFocusAccount();
        renderAccountList();
      });
    });
  }

  function transactionDate(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function renderTransactions() {
    var rows = state.transactions.slice(0, 8);
    var body = $('#activity-body');
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="4" class="empty-state">No transactions yet. Your activity will appear here.</td></tr>';
      return;
    }
    body.innerHTML = rows.map(function (tx) {
      var credit = String(tx.txType || '').toUpperCase() === 'CREDIT';
      var account = state.accounts.find(function (item) { return String(item.accountNumber) === String(tx.accountNumber); });
      return '<tr><td><div class="transaction-cell"><span class="transaction-mark">' + (credit ? '↙' : '↗') + '</span><span><strong>' + (credit ? 'Money received' : 'Transfer sent') + '</strong><small>' + escapeHtml(String(tx.txType || 'Transaction').toLowerCase()) + '</small></span></div></td>' +
        '<td>' + escapeHtml(transactionDate(tx.txDateTime)) + '</td><td>' + escapeHtml(maskedAccount(tx.accountNumber)) + '</td><td class="align-right ' + (credit ? 'amount-credit' : 'amount-debit') + '">' + (credit ? '+' : '−') + escapeHtml(formatMoney(tx.txAmount)) + '</td></tr>';
    }).join('');
  }

  function renderTransferAccounts() {
    var from = $('#from-account');
    var to = $('#to-account');
    if (!from || !to) return;
    var options = state.accounts.map(function (account) {
      return '<option value="' + escapeHtml(account.accountNumber) + '">' + escapeHtml(accountName(account) + ' · ' + maskedAccount(account.accountNumber) + ' · ' + formatMoney(account.accountBalance)) + '</option>';
    }).join('');
    from.innerHTML = options;
    to.innerHTML = options;
    if (state.selectedAccount) from.value = state.selectedAccount.accountNumber;
    if (state.accounts.length > 1) to.value = state.accounts.find(function (account) { return !state.selectedAccount || account.accountNumber !== state.selectedAccount.accountNumber; }).accountNumber;
  }

  function openTransfer() {
    if (!state.customer) return showToast('Choose or create a client profile first.');
    if (state.accounts.length < 2) return showToast('You need at least two accounts to make a transfer.');
    setMessage('#transfer-message', '');
    renderTransferAccounts();
    $('#transfer-dialog').showModal();
  }

  function openAccount() {
    if (!state.customer) return showToast('Create a client profile before opening an account.');
    setMessage('#account-message', '');
    $('#account-dialog').showModal();
  }

  function openCustomer() {
    setMessage('#customer-message', '');
    $('#customer-dialog').showModal();
  }

  function openProfile() {
    if (!state.customer) return showToast('Choose a client profile to see its details.');
    var customer = state.customer;
    var address = customer.customerAddress || {};
    var contact = customer.contactDetails || {};
    var location = [address.city, address.state, address.country].filter(Boolean).join(', ');
    $('#profile-details').innerHTML = '<div class="profile-detail"><span>CLIENT NAME</span><strong>' + escapeHtml([customer.firstName, customer.middleName, customer.lastName].filter(Boolean).join(' ')) + '</strong></div>' +
      '<div class="profile-detail"><span>CUSTOMER NUMBER</span><strong>' + escapeHtml(customer.customerNumber) + '</strong></div>' +
      '<div class="profile-detail"><span>EMAIL</span><strong>' + escapeHtml(contact.emailId || 'Not provided') + '</strong></div>' +
      '<div class="profile-detail"><span>LOCATION</span><strong>' + escapeHtml(location || 'Not provided') + '</strong></div>' +
      '<div class="profile-detail"><span>PROFILE STATUS</span><strong>' + escapeHtml(customer.status || 'Active') + '</strong></div>';
    $('#profile-dialog').showModal();
  }

  function reloadCurrent() {
    if (state.customer) loadCustomer(state.customer.customerNumber);
    else api('/customers/all').then(function (customers) { state.customers = customers || []; setupDashboard(); }).catch(function (error) { showToast(error.message); });
  }

  $('#login-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var username = $('#login-user').value.trim();
    var password = $('#login-password').value;
    state.token = btoa(unescape(encodeURIComponent(username + ':' + password)));
    setMessage('#login-message', 'Signing in securely…');
    api('/customers/me').then(function (customer) {
      if (customer && customer.customerNumber) {
        state.customer = customer;
        state.customers = [customer];
        return state.customers;
      }
      return api('/customers/all').then(function (customers) {
        state.customer = null;
        state.customers = Array.isArray(customers) ? customers : [];
        return state.customers;
      });
    }).then(function () {
      setMessage('#login-message', '');
      setupDashboard();
    }).catch(function (error) {
      state.token = '';
      setMessage('#login-message', error.status === 401 ? 'Those credentials were not accepted. Check your username and password.' : 'Could not connect to the banking service. ' + error.message);
    });
  });

  $('#customer-select').addEventListener('change', function (event) { loadCustomer(event.target.value); });
  $('#refresh-button').addEventListener('click', reloadCurrent);
  $('#profile-button').addEventListener('click', openProfile);
  $('#signout-button').addEventListener('click', function () { showLogin('You have signed out.'); });
  $('#view-all-button').addEventListener('click', function () { $('#activity-section').scrollIntoView({ behavior: 'smooth', block: 'center' }); });

  $$('[data-action="transfer"]').forEach(function (button) { button.addEventListener('click', function (event) { event.preventDefault(); openTransfer(); }); });
  $$('[data-action="account"]').forEach(function (button) { button.addEventListener('click', function (event) { event.preventDefault(); openAccount(); }); });
  $$('[data-view="overview"]').forEach(function (button) { button.addEventListener('click', function () { $('.nav-link.active').classList.remove('active'); button.classList.add('active'); $('#main-content').scrollIntoView({ behavior: 'smooth' }); }); });
  $$('[data-view="activity"]').forEach(function (button) { button.addEventListener('click', function () { $('.nav-link.active').classList.remove('active'); button.classList.add('active'); $('#activity-section').scrollIntoView({ behavior: 'smooth', block: 'center' }); }); });
  $$('[data-view="profile"]').forEach(function (button) { button.addEventListener('click', function (event) { event.preventDefault(); openProfile(); }); });

  $('#transfer-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var fromNumber = $('#from-account').value;
    var toNumber = $('#to-account').value;
    var amount = Number($('#transfer-amount').value);
    var source = state.accounts.find(function (account) { return String(account.accountNumber) === fromNumber; });
    if (fromNumber === toNumber) return setMessage('#transfer-message', 'Choose two different accounts.');
    if (!amount || amount <= 0) return setMessage('#transfer-message', 'Enter an amount greater than zero.');
    if (!source || amount > Number(source.accountBalance)) return setMessage('#transfer-message', 'The source account does not have enough available funds.');
    var confirmed = window.confirm('Transfer ' + formatMoney(amount) + ' from ' + maskedAccount(fromNumber) + ' to ' + maskedAccount(toNumber) + '?');
    if (!confirmed) return;
    setMessage('#transfer-message', 'Processing transfer…');
    api('/accounts/transfer/' + encodeURIComponent(state.customer.customerNumber), {
      method: 'PUT', body: JSON.stringify({ fromAccountNumber: Number(fromNumber), toAccountNumber: Number(toNumber), transferAmount: amount })
    }).then(function () {
      $('#transfer-dialog').close();
      $('#transfer-form').reset();
      showToast('Transfer submitted successfully.');
      reloadCurrent();
    }).catch(function (error) { setMessage('#transfer-message', error.message); });
  });

  $('#account-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var number = Number($('#new-account-number').value);
    if (!Number.isSafeInteger(number) || number <= 0) return setMessage('#account-message', 'Enter a valid account number.');
    var branchName = $('#new-account-branch').value.trim();
    var account = {
      accountNumber: number,
      accountType: $('#new-account-type').value,
      accountStatus: 'ACTIVE',
      accountBalance: Number($('#new-account-balance').value) || 0,
      bankInformation: { branchName: branchName, branchCode: 1001, routingNumber: 100100, branchAddress: { address1: branchName, city: 'Central', state: 'IN', zip: '00000', country: 'India' } }
    };
    setMessage('#account-message', 'Opening account…');
    api('/accounts/add/' + encodeURIComponent(state.customer.customerNumber), { method: 'POST', body: JSON.stringify(account) }).then(function () {
      $('#account-dialog').close();
      $('#account-form').reset();
      showToast('Your new account is ready.');
      reloadCurrent();
    }).catch(function (error) { setMessage('#account-message', error.message); });
  });

  $('#customer-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var firstName = $('#new-first-name').value.trim();
    var lastName = $('#new-last-name').value.trim();
    var customerNumber = Number($('#new-customer-number').value);
    if (!Number.isSafeInteger(customerNumber) || customerNumber <= 0) return setMessage('#customer-message', 'Enter a valid customer number.');
    var email = $('#new-customer-email').value.trim();
    var customer = {
      firstName: firstName, lastName: lastName, customerNumber: customerNumber, status: 'ACTIVE',
      contactDetails: { emailId: email, homePhone: '', workPhone: '' },
      customerAddress: { address1: '', address2: '', city: '', state: '', zip: '', country: '' }
    };
    setMessage('#customer-message', 'Creating client profile…');
    api('/customers/add', { method: 'POST', body: JSON.stringify(customer) }).then(function () {
      return api('/customers/all');
    }).then(function (customers) {
      state.customers = Array.isArray(customers) ? customers : [];
      state.customer = state.customers.find(function (item) { return String(item.customerNumber) === String(customerNumber); });
      $('#customer-dialog').close();
      $('#customer-form').reset();
      setupDashboard();
      showToast('Client profile created. You can now open an account.');
    }).catch(function (error) { setMessage('#customer-message', error.message); });
  });

  $$('.modal-close').forEach(function (button) { button.addEventListener('click', function () { var dialog = button.closest('dialog'); if (dialog) dialog.close(); }); });
  document.addEventListener('click', function (event) {
    if (event.target.matches('dialog.modal')) event.target.close();
  });
}());
