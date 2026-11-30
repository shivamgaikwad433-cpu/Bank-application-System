package com.coding.exercise.bankapp.domain;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class CustomerSignupRequest {

	private String firstName;
	private String middleName;
	private String lastName;
	private String emailId;
	private String password;
	private String homePhone;
	private String address1;
	private String address2;
	private String city;
	private String state;
	private String zip;
	private String country;
}
