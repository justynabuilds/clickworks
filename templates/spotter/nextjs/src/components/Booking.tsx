import { site, tel } from "@/data/site"
import BookingForm from "./BookingForm"
import { OpenTime } from "./Status"
import s from "./Booking.module.css"

export default function Booking() {
  return (
    <section id="contact" className={`panel panel--ink ${s.booking}`} aria-labelledby="booking-title">
      <div className={`wrap ${s.bookingGrid}`}>
        <div className={s.bookingSide}>
          <h2 id="booking-title" className="h2">
            {site.booking.title}
          </h2>
          <p className="lead">{site.booking.body}</p>
          <div className={s.bookingOpen}>
            <OpenTime className={s.bookingTime} />
            <a className={s.bookingCall} href={tel}>
              Or call {site.phone}
            </a>
          </div>
        </div>
        <BookingForm />
      </div>
    </section>
  )
}
