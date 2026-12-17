package cn.chenyuanhang.labflow.entity;

import jakarta.validation.constraints.*;
import java.time.*;

public class Booking {
    private Long id; @NotNull(message="请选择设备") private Long equipmentId; private String equipmentName; private String equipmentCode;
    @NotNull(message="请选择日期") private LocalDate bookingDate; @NotNull(message="请选择开始时间") private LocalTime startTime;
    @NotNull(message="请填写使用时长") @Positive(message="使用时长必须大于 0") private Integer durationMinutes;
    @NotBlank(message="请填写实验目的") private String purpose; private String applicant; private Long applicantId; private String priority; private String status; private String note; private LocalTime endTime; private String createdAt;
    public Long getId(){return id;} public void setId(Long v){id=v;} public Long getEquipmentId(){return equipmentId;} public void setEquipmentId(Long v){equipmentId=v;} public String getEquipmentName(){return equipmentName;} public void setEquipmentName(String v){equipmentName=v;} public String getEquipmentCode(){return equipmentCode;} public void setEquipmentCode(String v){equipmentCode=v;}
    public LocalDate getBookingDate(){return bookingDate;} public void setBookingDate(LocalDate v){bookingDate=v;} public LocalTime getStartTime(){return startTime;} public void setStartTime(LocalTime v){startTime=v;} public Integer getDurationMinutes(){return durationMinutes;} public void setDurationMinutes(Integer v){durationMinutes=v;} public String getPurpose(){return purpose;} public void setPurpose(String v){purpose=v;}
    public String getApplicant(){return applicant;} public void setApplicant(String v){applicant=v;} public Long getApplicantId(){return applicantId;} public void setApplicantId(Long v){applicantId=v;} public String getPriority(){return priority;} public void setPriority(String v){priority=v;} public String getStatus(){return status;} public void setStatus(String v){status=v;} public String getNote(){return note;} public void setNote(String v){note=v;} public LocalTime getEndTime(){return endTime;} public void setEndTime(LocalTime v){endTime=v;} public String getCreatedAt(){return createdAt;} public void setCreatedAt(String v){createdAt=v;}
}
