package cn.chenyuanhang.labflow.entity;

public class Equipment {
    private Long id; private String name; private String code; private String category; private String location; private String status; private String manager; private Integer dailyCapacity; private String demandLevel; private String nextMaintenance;
    public Long getId(){return id;} public void setId(Long v){id=v;} public String getName(){return name;} public void setName(String v){name=v;} public String getCode(){return code;} public void setCode(String v){code=v;}
    public String getCategory(){return category;} public void setCategory(String v){category=v;} public String getLocation(){return location;} public void setLocation(String v){location=v;} public String getStatus(){return status;} public void setStatus(String v){status=v;}
    public String getManager(){return manager;} public void setManager(String v){manager=v;} public Integer getDailyCapacity(){return dailyCapacity;} public void setDailyCapacity(Integer v){dailyCapacity=v;} public String getDemandLevel(){return demandLevel;} public void setDemandLevel(String v){demandLevel=v;} public String getNextMaintenance(){return nextMaintenance;} public void setNextMaintenance(String v){nextMaintenance=v;}
}
