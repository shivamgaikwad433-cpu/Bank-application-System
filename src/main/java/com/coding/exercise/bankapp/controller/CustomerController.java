package com.coding.exercise.bankapp.controller;

import java.util.List;
import java.security.Principal;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.coding.exercise.bankapp.domain.CustomerDetails;
import com.coding.exercise.bankapp.domain.AccountInformation;
import com.coding.exercise.bankapp.domain.CustomerSignupRequest;
import com.coding.exercise.bankapp.service.BankingServiceImpl;

import io.swagger.annotations.Api;
import io.swagger.annotations.ApiOperation;
import io.swagger.annotations.ApiResponse;
import io.swagger.annotations.ApiResponses;

@RestController
@RequestMapping("customers")
@Api(tags = { "Customer REST endpoints" })
public class CustomerController {

	@Autowired
	private BankingServiceImpl bankingService;

	@GetMapping(path = "/all")
	@ApiOperation(value = "Find all customers", notes = "Gets details of all the customers")
	@ApiResponses(value = { @ApiResponse(code = 200, message = "Success"),
			@ApiResponse(code = 400, message = "Bad Request"),
			@ApiResponse(code = 500, message = "Internal Server Error") })

	public List<CustomerDetails> getAllCustomers() {

		return bankingService.findAll();
	}

	@PostMapping(path = "/add")
	@ApiOperation(value = "Add a Customer", notes = "Add customer and create an account")
	@ApiResponses(value = { @ApiResponse(code = 200, message = "Success"),
			@ApiResponse(code = 400, message = "Bad Request"),
			@ApiResponse(code = 500, message = "Internal Server Error") })

	public ResponseEntity<Object> addCustomer(@RequestBody CustomerDetails customer) {

		return bankingService.addCustomer(customer);
	}

	@PostMapping(path = "/signup")
	@ApiOperation(value = "Register a new customer", notes = "Create a customer profile from the public registration page")
	public ResponseEntity<Object> signUp(@RequestBody CustomerSignupRequest request) {
		if (request == null || isBlank(request.getFirstName()) || isBlank(request.getLastName())
				|| isBlank(request.getEmailId()) || isBlank(request.getHomePhone())) {
			return ResponseEntity.badRequest().body("First name, last name, email, and phone are required.");
		}
		if (!request.getEmailId().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
			return ResponseEntity.badRequest().body("Enter a valid email address.");
		}
		if (request.getPassword() == null || request.getPassword().length() < 8) {
			return ResponseEntity.badRequest().body("Choose a password with at least 8 characters.");
		}

		CustomerDetails customer = CustomerDetails.builder()
				.firstName(request.getFirstName().trim())
				.middleName(request.getMiddleName())
				.lastName(request.getLastName().trim())
				.status("ACTIVE")
				.contactDetails(com.coding.exercise.bankapp.domain.ContactDetails.builder()
						.emailId(request.getEmailId().trim())
						.homePhone(request.getHomePhone().trim())
						.workPhone("")
						.build())
				.customerAddress(com.coding.exercise.bankapp.domain.AddressDetails.builder()
						.address1(request.getAddress1())
						.address2(request.getAddress2())
						.city(request.getCity())
						.state(request.getState())
						.zip(request.getZip())
						.country(request.getCountry())
						.build())
				.build();
		try {
			return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED)
					.body(bankingService.registerNewCustomer(customer, request.getEmailId(), request.getPassword()));
		} catch (IllegalArgumentException exception) {
			return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).body(exception.getMessage());
		}
	}

	@GetMapping(path = "/me")
	@ApiOperation(value = "Get signed-in customer profile")
	public ResponseEntity<CustomerDetails> getSignedInCustomer(Principal principal) {
		Long accountNumber;
		try {
			accountNumber = Long.valueOf(principal.getName());
		} catch (NumberFormatException exception) {
			return ResponseEntity.noContent().build();
		}
		CustomerDetails customer = bankingService.findCustomerByAccountNumber(accountNumber);
		return customer == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(customer);
	}

	private boolean isBlank(String value) {
		return value == null || value.trim().isEmpty();
	}

	@GetMapping(path = "/{customerNumber}")
	@ApiOperation(value = "Get customer details", notes = "Get Customer details by customer number.")
	@ApiResponses(value = {
			@ApiResponse(code = 200, message = "Success", response = CustomerDetails.class, responseContainer = "Object"),
			@ApiResponse(code = 400, message = "Bad Request"),
			@ApiResponse(code = 500, message = "Internal Server Error") })

	public CustomerDetails getCustomer(@PathVariable Long customerNumber) {

		return bankingService.findByCustomerNumber(customerNumber);
	}

	@GetMapping(path = "/{customerNumber}/accounts")
	@ApiOperation(value = "Get customer accounts", notes = "Find all accounts associated with a customer number")
	public List<AccountInformation> getCustomerAccounts(
			@PathVariable Long customerNumber) {
		return bankingService.findAccountsByCustomerNumber(customerNumber);
	}

	@PutMapping(path = "/{customerNumber}")
	@ApiOperation(value = "Update customer", notes = "Update customer and any other account information associated with him.")
	@ApiResponses(value = { @ApiResponse(code = 200, message = "Success", response = Object.class),
			@ApiResponse(code = 400, message = "Bad Request"),
			@ApiResponse(code = 500, message = "Internal Server Error") })

	public ResponseEntity<Object> updateCustomer(@RequestBody CustomerDetails customerDetails,
			@PathVariable Long customerNumber) {

		return bankingService.updateCustomer(customerDetails, customerNumber);
	}

	@DeleteMapping(path = "/{customerNumber}")
	@ApiOperation(value = "Delete customer and related accounts", notes = "Delete customer and all accounts associated with him.")
	@ApiResponses(value = { @ApiResponse(code = 200, message = "Success", response = Object.class),
			@ApiResponse(code = 400, message = "Bad Request"),
			@ApiResponse(code = 500, message = "Internal Server Error") })

	public ResponseEntity<Object> deleteCustomer(@PathVariable Long customerNumber) {

		return bankingService.deleteCustomer(customerNumber);
	}

}
