package com.coding.exercise.bankapp.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.security.config.annotation.authentication.builders.AuthenticationManagerBuilder;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.WebSecurityConfigurerAdapter;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.coding.exercise.bankapp.service.CustomerUserDetailsService;

/**
 * 
 * Spring security denied access to h2-console.
 * This configuration will resolve 403 forbidden error when accessing h2-console.
 * 
 * @author sbathina
 *
 */
@Configuration
public class SecurityConfig extends WebSecurityConfigurerAdapter {

	@Autowired
	private CustomerUserDetailsService customerUserDetailsService;

	@Value("${spring.security.user.name:bankapp}")
	private String demoUsername;

	@Value("${spring.security.user.password:changeit}")
	private String demoPassword;

	@Bean
	public PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

	@Override
	protected void configure(AuthenticationManagerBuilder auth) throws Exception {
		auth.userDetailsService(customerUserDetailsService).passwordEncoder(passwordEncoder());
		auth.inMemoryAuthentication().withUser(demoUsername).password(passwordEncoder().encode(demoPassword)).roles("USER");
	}

    @Override
    protected void configure(HttpSecurity httpSecurity) throws Exception {
		httpSecurity.authorizeRequests()
				.antMatchers("/", "/index.html", "/signup.html", "/dashboard.css", "/dashboard-overrides.css", "/dashboard.js", "/signup.css", "/signup.js", "/favicon.ico").permitAll()
				.antMatchers(HttpMethod.POST, "/customers/signup").permitAll()
				.antMatchers("/h2-console/**").permitAll()
				.anyRequest().authenticated();

        httpSecurity.csrf().disable();
        httpSecurity.headers().frameOptions().disable();
		httpSecurity.httpBasic();
    }
}
