// GENERATED SKELETON from UDML - manual review required
public class Booking {
  private String id; // string
  private String /*ref*/ userId; // EntityRef(User)
  private String /*ref*/ roomId; // EntityRef(Room)
  private String name; // string
  private Integer numOfGuests; // integer
  private String agency; // string
  private String /*ref*/ customerTypeId; // EntityRef(CustomerType)
  private String country; // string
  private LocalDate startDate; // date
  private LocalDate endDate; // date
  private Integer numOfNights; // integer
  private String /*enum*/ status; // enum
  private BigDecimal charge; // money
  private BigDecimal received; // money
  private BigDecimal commission; // money
  private BigDecimal rentalTax; // money
  private BigDecimal balance; // money
  private BigDecimal rentalSubTotal; // money
  private LocalDate dueDate; // date
  private String identification; // string
  private String afm; // string
  private String email; // string
  private String tel; // string
  private String voucher; // string
  private String taxRefNumber; // string
  private String invoiceNumber; // string
  private String platformReservationId; // string
  private String extraInfo; // string
  private LocalDateTime requestDateTime; // datetime
}
