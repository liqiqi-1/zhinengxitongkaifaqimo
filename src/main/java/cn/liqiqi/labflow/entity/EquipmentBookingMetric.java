package cn.liqiqi.labflow.entity;

public class EquipmentBookingMetric {
    private Long equipmentId;
    private String equipmentName;
    private String equipmentCode;
    private String location;
    private long bookingCount;
    private long bookedMinutes;

    public Long getEquipmentId() { return equipmentId; }
    public void setEquipmentId(Long equipmentId) { this.equipmentId = equipmentId; }
    public String getEquipmentName() { return equipmentName; }
    public void setEquipmentName(String equipmentName) { this.equipmentName = equipmentName; }
    public String getEquipmentCode() { return equipmentCode; }
    public void setEquipmentCode(String equipmentCode) { this.equipmentCode = equipmentCode; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public long getBookingCount() { return bookingCount; }
    public void setBookingCount(long bookingCount) { this.bookingCount = bookingCount; }
    public long getBookedMinutes() { return bookedMinutes; }
    public void setBookedMinutes(long bookedMinutes) { this.bookedMinutes = bookedMinutes; }
}
