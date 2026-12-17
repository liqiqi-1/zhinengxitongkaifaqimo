package cn.chenyuanhang.labflow.service;
import org.springframework.stereotype.Service; import javax.crypto.SecretKeyFactory; import javax.crypto.spec.PBEKeySpec; import java.security.MessageDigest; import java.util.Base64;
@Service public class PasswordService {
    public boolean matches(String raw,String stored){
        try { String[] f=stored.split("\\$",-1); if(f.length!=4||!"pbkdf2".equals(f[0])) return false; int it=Integer.parseInt(f[1]); if(it<100000||it>1000000)return false; byte[] salt=Base64.getDecoder().decode(f[2]); byte[] exp=Base64.getDecoder().decode(f[3]); PBEKeySpec spec=new PBEKeySpec(raw.toCharArray(),salt,it,exp.length*8); byte[] actual=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(); spec.clearPassword(); return MessageDigest.isEqual(exp,actual); } catch(Exception e){return false;}
    }
}
