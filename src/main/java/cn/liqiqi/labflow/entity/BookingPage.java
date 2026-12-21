package cn.liqiqi.labflow.entity;

import java.util.List;

public record BookingPage(List<Booking> items, long total, int page, int size) { }
