package cn.chenyuanhang.labflow.entity;

public class User {
    private Long id; private String username; private String password; private String displayName; private String role; private String avatarColor;
    public Long getId(){return id;} public void setId(Long v){id=v;} public String getUsername(){return username;} public void setUsername(String v){username=v;}
    public String getPassword(){return password;} public void setPassword(String v){password=v;} public String getDisplayName(){return displayName;} public void setDisplayName(String v){displayName=v;}
    public String getRole(){return role;} public void setRole(String v){role=v;} public String getAvatarColor(){return avatarColor;} public void setAvatarColor(String v){avatarColor=v;}
}
