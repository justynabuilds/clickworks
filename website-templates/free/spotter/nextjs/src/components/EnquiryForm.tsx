import { site, tel } from "@/data/site"

const { booking } = site

export default function EnquiryForm() {
  return (
    <div className="form" data-step="0">
      <div className="form__card">
        <form className="form__face form__front" method="post" action={site.formEndpoint || undefined} data-demo={site.formEndpoint ? undefined : ""}>
          <div className="form__top">
            <button className="form__return" type="button">Back</button>
            <p className="form__progress" aria-live="polite"><span data-count="">Step 1 of 3</span><span className="form__pips" aria-hidden="true"><i /><i /><i /></span></p>
          </div>
          <div className="form__steps">
            <div className="form__step" data-on="">
              <h3 className="form__question" tabIndex={-1}>{booking.question}</h3>
              <div className="form__choices">
                {booking.choices.map((choice) => (
                  <button key={choice.label} className="option" type="button" value={choice.label} aria-pressed="false"><b>{choice.label}</b>{choice.detail && <small>{choice.detail}</small>}</button>
                ))}
              </div>
            </div>
            <div className="form__step">
              <h3 className="form__question" tabIndex={-1}>When suits you?</h3>
              <div className="form__soon" />
              <p className="form__label form__label--days">Or pick a day</p>
              <div className="form__days" />
              <div className="form__times" role="group" aria-label="What time?" />
            </div>
            <div className="form__step">
              <h3 className="form__question" tabIndex={-1}>How can I reach you?</h3>
              <div className="form__replies" role="group" aria-label="Reply by">
                {booking.replies.map((reply, i) => (
                  <button key={reply.label} className="option" type="button" value={reply.label} aria-pressed={i === 0 ? "true" : "false"} data-say={reply.say} data-send={reply.send}><b>{reply.label}</b></button>
                ))}
              </div>
              <div className="form__fields">
                <div className="form__pair form__pair--always">
                  <div data-field="">
                    <label className="form__label" htmlFor="name" data-wrong-text="Please add your name.">Your name</label>
                    <input type="text" id="name" name="Name" autoComplete="name" required />
                  </div>
                  <div data-field="">
                    <label className="form__label" htmlFor="phone" data-wrong-text="Please add a number I can call.">Phone number</label>
                    <input type="tel" id="phone" name="Phone" autoComplete="tel" required />
                  </div>
                </div>
                <div className="form__pair">
                  <div data-field="">
                    <label className="form__label" htmlFor="postcode" data-wrong-text="Please fill this in.">Postcode</label>
                    <input type="text" id="postcode" name="Postcode" autoComplete="postal-code" required />
                  </div>
                  <div>
                    <label className="form__label" htmlFor="message">What would you like to work on?</label>
                    <textarea id="message" name="Message" rows={1} />
                  </div>
                </div>
                <div className="form__foot">
                  <div data-field="">
                    <label className="form__agree">
                      <input type="checkbox" name="Agreed" value="Yes" required />
                      <span><span data-wrong-text="Please tick this so I can reply.">I agree to be contacted about this.</span> <a className="link" href="/privacy" target="_blank">How I use your details</a></span>
                    </label>
                  </div>
                  <button className="btn btn--ink" type="submit">{booking.replies[0].send}</button>
                </div>
              </div>
            </div>
          </div>
          <p className="form__note" role="status" data-fail={`That didn’t send. Please try again, or call me on ${site.phone}.`}>Takes under a minute. I only use your number to get back to you.</p>
          <input type="hidden" name="Interested in" />
          <input type="hidden" name="When" />
          <input type="hidden" name="Reply by" value={booking.replies[0].label} />
        </form>
        <div className="form__face form__back" inert>
          <p className="form__business">{site.business}</p>
          <div className="form__thanks">
            <p tabIndex={-1}>Thanks.</p>
            <p />
          </div>
          <div className="form__answers" />
          <div className="form__next">
            <span>Need me sooner? <a href={tel}>{site.phone}</a></span>
            <a className="btn btn--ink" href="/contact.vcf" download>Save my number</a>
          </div>
        </div>
      </div>
    </div>
  )
}
