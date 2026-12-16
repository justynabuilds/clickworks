import { site, tel } from "@/data/site"
import EnquiryForm from "@/components/EnquiryForm"

const { booking } = site

export default function Enquiry() {
  return (
    <section className="band enquiry" aria-labelledby="enquiry-title">
      <div className="panel panel--ink" id="contact" data-rise="tall">
        <div className="inner">
          <div className="enquiry__intro">
            <div className="enquiry__title">
              <h2 className="t-section" id="enquiry-title">{booking.title}</h2>
              <p className="t-lede">{booking.body}</p>
            </div>
            <div className="enquiry__reach">
              <div className="enquiry__open">
                <p className="t-lede" data-open-line="">&nbsp;</p>
                <p className="enquiry__time" data-open-time="">&nbsp;</p>
              </div>
              <a className="link-on-ink t-item" href={tel}>Or call {site.phone}</a>
            </div>
          </div>
          <EnquiryForm />
        </div>
      </div>
    </section>
  )
}
