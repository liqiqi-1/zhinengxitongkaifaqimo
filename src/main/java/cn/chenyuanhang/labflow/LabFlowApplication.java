package cn.chenyuanhang.labflow;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("cn.chenyuanhang.labflow.mapper")
public class LabFlowApplication {
    public static void main(String[] args) { SpringApplication.run(LabFlowApplication.class, args); }
}
