package cn.chenyuanhang.labflow.service;
import org.junit.jupiter.api.Test; import static org.junit.jupiter.api.Assertions.*;
class PasswordServiceTest {private final PasswordService service=new PasswordService();private final String stored="pbkdf2$310000$3vrkaVFPu6kTUBLqeN2J4w==$eGZMQwd5ZI2/cGRidPCSYd1OKKZIemB+XauwxTI0SNs=";@Test void matches(){assertTrue(service.matches("labflow123",stored));}@Test void rejects(){assertFalse(service.matches("incorrect",stored));assertFalse(service.matches("labflow123","plain-text"));}}
