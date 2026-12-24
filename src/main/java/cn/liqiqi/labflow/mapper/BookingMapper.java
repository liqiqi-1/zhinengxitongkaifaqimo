package cn.liqiqi.labflow.mapper;

import cn.liqiqi.labflow.entity.Booking;
import cn.liqiqi.labflow.entity.BookingAnalyticsTotals;
import cn.liqiqi.labflow.entity.DailyBookingMetric;
import cn.liqiqi.labflow.entity.EquipmentBookingMetric;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDate;
import java.util.List;

@Mapper
public interface BookingMapper {
    String BOOKING_COLUMNS = "b.id, b.equipment_id, e.name AS equipment_name, e.code AS equipment_code, "
            + "b.booking_date, b.start_time, b.duration_minutes, "
            + "ADDTIME(b.start_time, SEC_TO_TIME(b.duration_minutes * 60)) AS end_time, "
            + "b.purpose, u.display_name AS applicant, b.applicant_id, b.priority, b.status, b.note, "
            + "DATE_FORMAT(b.created_at, '%Y-%m-%d %H:%i') AS created_at";

    @Select("SELECT " + BOOKING_COLUMNS
            + " FROM booking b JOIN equipment e ON e.id = b.equipment_id"
            + " JOIN sys_user u ON u.id = b.applicant_id"
            + " WHERE (#{status} IS NULL OR b.status = #{status})"
            + " AND (#{date} IS NULL OR b.booking_date = #{date})"
            + " AND (#{equipmentId} IS NULL OR b.equipment_id = #{equipmentId})"
            + " AND (#{keyword} IS NULL OR e.name LIKE CONCAT('%', #{keyword}, '%')"
            + " OR e.code LIKE CONCAT('%', #{keyword}, '%')"
            + " OR u.display_name LIKE CONCAT('%', #{keyword}, '%')"
            + " OR b.purpose LIKE CONCAT('%', #{keyword}, '%'))"
            + " ORDER BY b.booking_date DESC, b.start_time"
            + " LIMIT #{size} OFFSET #{offset}")
    List<Booking> findPage(@Param("status") String status, @Param("date") LocalDate date,
                           @Param("equipmentId") Long equipmentId, @Param("keyword") String keyword,
                           @Param("size") int size, @Param("offset") int offset);

    @Select("SELECT COUNT(*) FROM booking b JOIN equipment e ON e.id = b.equipment_id"
            + " JOIN sys_user u ON u.id = b.applicant_id"
            + " WHERE (#{status} IS NULL OR b.status = #{status})"
            + " AND (#{date} IS NULL OR b.booking_date = #{date})"
            + " AND (#{equipmentId} IS NULL OR b.equipment_id = #{equipmentId})"
            + " AND (#{keyword} IS NULL OR e.name LIKE CONCAT('%', #{keyword}, '%')"
            + " OR e.code LIKE CONCAT('%', #{keyword}, '%')"
            + " OR u.display_name LIKE CONCAT('%', #{keyword}, '%')"
            + " OR b.purpose LIKE CONCAT('%', #{keyword}, '%'))")
    long countPage(@Param("status") String status, @Param("date") LocalDate date,
                   @Param("equipmentId") Long equipmentId, @Param("keyword") String keyword);

    @Select("SELECT COUNT(*) AS total_applications, "
            + "COALESCE(SUM(CASE WHEN status = '待审核' THEN 1 ELSE 0 END), 0) AS pending_bookings, "
            + "COALESCE(SUM(CASE WHEN status = '已通过' THEN 1 ELSE 0 END), 0) AS approved_bookings, "
            + "COALESCE(SUM(CASE WHEN status = '已驳回' THEN 1 ELSE 0 END), 0) AS rejected_bookings, "
            + "COALESCE(SUM(CASE WHEN status = '冲突' THEN 1 ELSE 0 END), 0) AS conflict_bookings "
            + "FROM booking WHERE booking_date BETWEEN #{startDate} AND #{endDate}")
    BookingAnalyticsTotals findAnalyticsTotals(@Param("startDate") LocalDate startDate,
                                               @Param("endDate") LocalDate endDate);

    @Select("SELECT booking_date AS booking_date, "
            + "SUM(CASE WHEN status IN ('待审核', '已通过') THEN 1 ELSE 0 END) AS scheduled_bookings, "
            + "SUM(CASE WHEN status = '冲突' THEN 1 ELSE 0 END) AS conflicts "
            + "FROM booking WHERE booking_date BETWEEN #{startDate} AND #{endDate} "
            + "GROUP BY booking_date ORDER BY booking_date")
    List<DailyBookingMetric> findDailyAnalytics(@Param("startDate") LocalDate startDate,
                                                @Param("endDate") LocalDate endDate);

    @Select("SELECT e.id AS equipment_id, e.name AS equipment_name, e.code AS equipment_code, "
            + "e.location AS location, COUNT(b.id) AS booking_count, "
            + "COALESCE(SUM(b.duration_minutes), 0) AS booked_minutes "
            + "FROM equipment e LEFT JOIN booking b ON b.equipment_id = e.id "
            + "AND b.booking_date BETWEEN #{startDate} AND #{endDate} "
            + "AND b.status IN ('待审核', '已通过') "
            + "GROUP BY e.id, e.name, e.code, e.location "
            + "ORDER BY booking_count DESC, booked_minutes DESC, e.name ASC LIMIT 8")
    List<EquipmentBookingMetric> findEquipmentAnalytics(@Param("startDate") LocalDate startDate,
                                                        @Param("endDate") LocalDate endDate);

    @Select("SELECT " + BOOKING_COLUMNS
            + " FROM booking b JOIN equipment e ON e.id = b.equipment_id"
            + " JOIN sys_user u ON u.id = b.applicant_id"
            + " WHERE b.equipment_id = #{equipmentId} AND b.booking_date = #{date}"
            + " AND b.status IN ('待审核', '已通过') ORDER BY b.start_time")
    List<Booking> findForSchedule(@Param("equipmentId") Long equipmentId,
                                  @Param("date") LocalDate date);

    @Select("SELECT COUNT(*) FROM booking WHERE booking_date = #{date} AND status IN ('待审核', '已通过')")
    int countByDate(LocalDate date);

    @Select("SELECT COUNT(*) FROM booking WHERE status = '待审核'")
    int countPending();

    @Select("SELECT COUNT(*) FROM booking WHERE booking_date = #{date} AND status = '冲突'")
    int countConflicts(LocalDate date);

    @Select("SELECT " + BOOKING_COLUMNS
            + " FROM booking b JOIN equipment e ON e.id = b.equipment_id"
            + " JOIN sys_user u ON u.id = b.applicant_id"
            + " WHERE b.booking_date = #{date} AND b.status IN ('待审核', '已通过')"
            + " ORDER BY b.start_time LIMIT 5")
    List<Booking> findNextByDate(LocalDate date);

    @Select("SELECT " + BOOKING_COLUMNS
            + " FROM booking b JOIN equipment e ON e.id = b.equipment_id"
            + " JOIN sys_user u ON u.id = b.applicant_id"
            + " WHERE b.status = '待审核'"
            + " ORDER BY CASE b.priority WHEN '高' THEN 1 WHEN '中' THEN 2 ELSE 3 END, b.created_at"
            + " LIMIT 6")
    List<Booking> findPending();

    @Insert("INSERT INTO booking(equipment_id, booking_date, start_time, duration_minutes, purpose, "
            + "applicant_id, priority, status, note)"
            + " VALUES(#{equipmentId}, #{bookingDate}, #{startTime}, #{durationMinutes}, #{purpose}, "
            + "#{applicantId}, #{priority}, '待审核', #{note})")
    @Options(useGeneratedKeys = true, keyProperty = "id")
    int insert(Booking booking);

    @Update("UPDATE booking SET status = #{status}, note = #{note}"
            + " WHERE id = #{id} AND status = '待审核'")
    int updatePendingStatus(@Param("id") Long id, @Param("status") String status,
                            @Param("note") String note);

    @Delete("DELETE FROM booking WHERE id = #{id} AND status = '待审核'"
            + " AND (applicant_id = #{userId} OR #{administrator} = true)")
    int deletePending(@Param("id") Long id, @Param("userId") Long userId,
                      @Param("administrator") boolean administrator);
}
