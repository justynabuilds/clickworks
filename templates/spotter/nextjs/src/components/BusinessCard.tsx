import { address, site } from "@/data/site"
import { card } from "@/lib/card"
import Icon from "@/components/Icon"

const { pose } = card

export default function BusinessCard() {
  return (
    <div className="card" role="group" aria-label={card.label} style={{ "--cut": card.cut }}>
      <div className="card__scale" aria-hidden="true">
        <div className="card__drop" style={{ transform: pose.drop }} />
        <svg className="card__plies" viewBox="0 0 55 85">
          {pose.layers.map((d, i) => <path key={i} d={d} fill={i === 1 ? "var(--ink)" : "var(--edge)"} />)}
        </svg>
        <div className="card__box" style={{ transform: pose.box }}>
          <div className="card__face card__face--front">
            <div className="card__print">
              <div className="card__symbol"><Icon name="trade" size={24} /></div>
              <p className="card__status" style={card.statusStyle} />
              {card.name.map((line) => <p key={line.text} className="card__name" style={line.style}>{line.text}</p>)}
              <div className="card__lines" style={card.frontStyle}>
                <b>{site.tagline}</b>
                {card.owner && <b>{card.owner}</b>}
                <span>{site.role}</span>
                <span>{site.phone}</span>
              </div>
            </div>
            <svg className="card__line" viewBox="0 0 55 85" preserveAspectRatio="none"><polygon points={card.edge} /></svg>
            <div className="card__shade" />
          </div>
          <div className="card__face card__face--back">
            <div className="card__print">
              <p className="card__scan" style={card.scanStyle} data-for="call">Scan to call</p>
              <p className="card__scan" style={card.scanStyle} data-for="save">Scan to save</p>
              <div className="card__window" />
              <svg className="card__qr" viewBox={`0 0 ${card.call.size} ${card.call.size}`} shapeRendering="crispEdges" data-for="call"><path d={card.call.d} fill="currentColor" /></svg>
              <svg className="card__qr" viewBox={`0 0 ${card.save.size} ${card.save.size}`} shapeRendering="crispEdges" data-for="save"><path d={card.save.d} fill="currentColor" /></svg>
              <div className="card__lines" style={card.backStyle}>
                <b>{site.phone}</b>
                <span>{card.mailbox}@<wbr />{card.domain}</span>
                <span>{address}</span>
              </div>
            </div>
            <svg className="card__line" viewBox="0 0 55 85" preserveAspectRatio="none"><polygon points={card.edge} /></svg>
            <div className="card__shade" />
          </div>
        </div>
      </div>
      <button className="card__turn" type="button" aria-label="Turn the card over" />
    </div>
  )
}
