package cn.chenyuanhang.labflow.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PasswordServiceTest {
    private static final String STORED_PASSWORD =
            "pbkdf2$310000$3vrkaVFPu6kTUBLqeN2J4w==$eGZMQwd5ZI2/cGRidPCSYd1OKKZIemB+XauwxTI0SNs=";

    private final PasswordService passwordService = new PasswordService();

    @Test
    void matchesSeedAccountPassword() {
        assertTrue(passwordService.matches("labflow123", STORED_PASSWORD));
    }

    @Test
    void rejectsIncorrectAndMalformedPasswords() {
        assertFalse(passwordService.matches("incorrect", STORED_PASSWORD));
        assertFalse(passwordService.matches("labflow123", "plain-text"));
    }
}
