(function () {
  'use strict';

  var form = document.getElementById('signup-form');
  var message = document.getElementById('signup-message');
  var submit = document.getElementById('signup-submit');

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    message.textContent = '';
    if (!form.reportValidity()) return;
    var fields = new FormData(form);
    var payload = {};
    ['firstName', 'middleName', 'lastName', 'emailId', 'homePhone', 'password', 'address1', 'address2', 'city', 'state', 'zip', 'country'].forEach(function (key) {
      payload[key] = String(fields.get(key) || '').trim();
    });
    payload.password = String(fields.get('password') || '');
    if (payload.password.length < 8) {
      message.textContent = 'Choose a password with at least 8 characters.';
      return;
    }
    if (payload.password !== String(fields.get('confirmPassword') || '')) {
      message.textContent = 'The passwords do not match.';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.emailId)) {
      message.textContent = 'Enter a valid email address.';
      return;
    }
    submit.disabled = true;
    submit.innerHTML = 'Creating your profile…';
    fetch('/bank-api/customers/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (response) {
      return response.text().then(function (body) {
        var data;
        try { data = body ? JSON.parse(body) : {}; } catch (ignore) { data = { message: body }; }
        if (!response.ok) throw new Error(data.message || body || 'Registration could not be completed.');
        return data;
      });
    }).then(function (customer) {
      document.getElementById('created-account-number').textContent = customer.accountNumber || 'Created';
      document.getElementById('created-customer-number').textContent = customer.customerNumber || '—';
      document.getElementById('signup-card').classList.add('hidden');
      document.getElementById('signup-success').classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }).catch(function (error) {
      message.textContent = error.message || 'Could not connect to the banking service. Please try again.';
      submit.disabled = false;
      submit.innerHTML = 'Create my profile <span>→</span>';
    });
  });
}());
