package com.coding.exercise.bankapp.service;

import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.coding.exercise.bankapp.model.Customer;
import com.coding.exercise.bankapp.model.CustomerAccountXRef;
import com.coding.exercise.bankapp.repository.CustomerRepository;
import com.coding.exercise.bankapp.repository.CustomerAccountXRefRepository;

@Service
public class CustomerUserDetailsService implements UserDetailsService {

	private final CustomerRepository customerRepository;
	private final CustomerAccountXRefRepository accountXRefRepository;

	public CustomerUserDetailsService(CustomerRepository customerRepository, CustomerAccountXRefRepository accountXRefRepository) {
		this.customerRepository = customerRepository;
		this.accountXRefRepository = accountXRefRepository;
	}

	@Override
	public UserDetails loadUserByUsername(String accountNumberText) throws UsernameNotFoundException {
		Long accountNumber;
		try {
			accountNumber = Long.valueOf(accountNumberText);
		} catch (NumberFormatException exception) {
			throw new UsernameNotFoundException("Enter the account number shown after signup.");
		}
		CustomerAccountXRef link = accountXRefRepository.findByAccountNumber(accountNumber).stream().findFirst()
				.orElseThrow(() -> new UsernameNotFoundException("No account found for this number."));
		Customer customer = customerRepository.findByCustomerNumber(link.getCustomerNumber())
				.orElseThrow(() -> new UsernameNotFoundException("No customer account found for this number."));
		if (customer.getPasswordHash() == null || customer.getPasswordHash().trim().isEmpty()) {
			throw new UsernameNotFoundException("No sign-in credentials are set for this customer.");
		}
		return User.withUsername(accountNumberText)
				.password(customer.getPasswordHash())
				.roles("USER")
				.disabled(!"ACTIVE".equalsIgnoreCase(customer.getStatus()))
				.build();
	}
}
