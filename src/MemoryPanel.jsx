import React, { useState } from "react";
import { SlidersHorizontal, Shuffle, Check, ArrowRight } from "lucide-react";
import { axes, pairChange, profileFor, profileText } from "./calibration.mjs";
import { scopeLabel, lineFor, shortlist } from "./taste.mjs";

import { contextFor } from "./direction.mjs";
import { recipeFor } from "./product.mjs";
import { memory } from "./engine.mjs";
export function ConsultationPreview({ doc, label }) {
  const brief = doc.lab?.brief || {},
    pool = shortlist(memory, doc.id, contextFor(doc, label), brief);
  const facts = recipeFor({ ...brief, recipe: doc.lab?.recipe });
  return !pool.picks.length && !facts && !pool.blocked ? null : (
    <details className="crDetail">
      <summary>
        {label}参考 · {pool.picks.length} 条{facts ? "与已确认产品资料" : ""}
      </summary>
      <MemoryStatus pool={pool} />
      {pool.picks.map((t) => (
        <p key={t.id}>{lineFor(t)}</p>
      ))}
      {facts && <p>{facts}</p>}
    </details>
  );
}
export function MemoryStatus({ pool, picks = pool.picks }) {
  const hints = profileText(picks);
  return (
    <>
      {hints && <small className="memoryHint">本轮倾向　{hints}</small>}
      {pool.blocked && (
        <p role="alert" className="crError">
          {pool.blocked}
        </p>
      )}
      {!!pool.conflicts.length && (
        <details className="crDetail">
          <summary>查看 {pool.conflicts.length} 处冲突与取舍</summary>
          {pool.conflicts.map(({ winner, omitted, hard }) => (
            <div key={omitted.id} className="conflict">
              <b>
                {hard ? "待确认" : "优先"}　{winner.kind} · {winner.text}
              </b>
              <small>
                {scopeLabel(winner)}　{winner.why}
              </small>
              <small>
                {hard ? "相互矛盾" : "本轮略过"}　{omitted.kind} ·{" "}
                {omitted.text}（{scopeLabel(omitted)}）
              </small>
            </div>
          ))}
        </details>
      )}
    </>
  );
}
const keys = Object.keys(axes);
// Use a single local cup and vary only the selected visual treatment.
function Visual({ axis, high }) {
  const is = (k) => axis === k;
  const src = "guava";
  const frame = {
    background: is("warmth") ? (high ? "#ffeac5" : "#d6ecf9") : "#f5e4d7",
  };
  const cup = {
    width: is("focus") ? (high ? "110%" : "32%") : "65%",
    transform:
      is("energy") && high
        ? "rotate(-19deg)"
        : is("focus") && high
          ? "scale(1.37)"
          : "none",
    filter: is("chroma")
      ? high
        ? "saturate(1.7)"
        : "saturate(.34)"
      : is("light")
        ? high
          ? "brightness(1.07) contrast(.86) drop-shadow(14px 9px 14px #56220938)"
          : "contrast(1.32) drop-shadow(18px 9px 0 #57220954)"
        : "drop-shadow(4px 8px 8px #56220924)",
  };
  return (
    <div className="trainCard" style={frame}>
      {is("minimalism") &&
        !high &&
        [0, 1, 2, 3, 4, 5].map((i) => (
          <img
            key={i}
            alt=""
            className="prop"
            style={{
              left: (i % 2 ? 70 : -13) + "%",
              top: Math.floor(i / 2) * 33 - 6 + "%",
              transform: "rotate(" + (i * 32 - 54) + "deg)",
            }}
            src={window.ART.guava}
          />
        ))}
      <div style={{ fontSize: is("type") ? (high ? 30 : 12) : 18 }}>
        春日粉芭乐
      </div>
      {is("realism") && !high ? (
        <svg
          viewBox="0 0 124 180"
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "26%",
            left: "25%",
            width: "50%",
            height: "68%",
          }}
        >
          <path d="M22 18H102L91 166Q62 174 33 166Z" fill="#ef7d7a" />
          <path d="M22 18H102L97 95L28 82Z" fill="#feaa9b" />
          <path d="M26 66L99 72L96 113L28 108Z" fill="#fcb4a7" />
          <path d="M17 13H106V23H17Z" fill="#fffdf7" />
          <text x="35" y="95" fontSize="13" fill="#275b45" fontWeight="bold">
            LINLEE
          </text>
          <circle cx="27" cy="148" r="26" fill="#c6d451" />
          <circle cx="27" cy="148" r="22" fill="#f99072" />
        </svg>
      ) : (
        <img src={window.ART[src]} style={cup} alt="" />
      )}
    </div>
  );
}
export function MemoryPanel({ pool, onDraft }) {
  const values = profileFor(pool.picks);
  const [step, go] = useState(() =>
      Math.max(
        0,
        keys.findIndex((k) => values[k] === undefined),
      ),
    ),
    [choice, choose] = useState(null),
    [swapped, rotate] = useState(() => Math.random() < 0.5);
  const next = (n) => {
    go((n + keys.length) % keys.length);
    choose(null);
    rotate(Math.random() < 0.5);
  };
  const axis = keys[step],
    [title, low, high] = axes[axis];
  const sources = pool.picks.filter((t) =>
    Object.hasOwn(profileFor([t]), axis),
  );
  const candidate = "偏好" + (choice ? high : low);
  return (
    <section className="memoryPanel">
      <div className="row">
        <SlidersHorizontal size={16} />
        <b>本项目的审美倾向</b>
        <span className="grow" />
        <small>已校准 {Object.keys(values).length} / 8</small>
      </div>
      <div className="axisGrid">
        {keys.map((k, i) => {
          const v = values[k],
            [name, a, b] = axes[k];
          return (
            <button
              key={k}
              type="button"
              aria-pressed={i === step}
              onClick={() => next(i)}
            >
              <span>{name}</span>
              <span>
                {v === undefined
                  ? "待确认"
                  : v === 50
                    ? "均衡"
                    : v > 50
                      ? b
                      : a}
              </span>
              <i>{v !== undefined && <u style={{ left: v + "%" }} />}</i>
            </button>
          );
        })}
      </div>
      <small>
        按本次适用的确认记录计算。圆点表示偏向，空白表示尚未校准。点选维度可单独练习。
      </small>
      {!!sources.length && (
        <div className="axisSources">
          <b>{title} · 判断依据</b>
          {sources.map((t) => (
            <small key={t.id}>
              {t.kind}「{t.text}」 · {scopeLabel(t)}
              {t.votes > 1 ? " · " + t.votes + " 张确认" : ""}
            </small>
          ))}
        </div>
      )}
      <MemoryStatus pool={pool} />
      <details className="training">
        <summary>
          <Shuffle size={15} />
          盲选练习　{step + 1} / 8 <span className="grow" />
          挑一张更合眼缘的
        </summary>
        <div className="trainGrid">
          {[swapped, !swapped].map((v, i) => (
            <button
              type="button"
              key={i}
              aria-label={i ? "选 B" : "选 A"}
              aria-pressed={choice === v}
              onClick={() => choose(v)}
            >
              <Visual axis={axis} high={v} />
              <span>
                {choice === v && <Check size={14} />} 选 {i ? "B" : "A"}
              </span>
            </button>
          ))}
        </div>
        {choice !== null && (
          <div className="candidate">
            <div>
              <b>候选偏好 · {candidate}</b>
              <small>填写理由、确认范围后才会记住。</small>
            </div>
            <button
              className="primary"
              onClick={() =>
                onDraft({
                  axis,
                  delta: pairChange(choice ? 90 : 30, choice ? 30 : 90),
                  text: candidate,
                  board: "calibration-" + axis,
                  source: "本机盲选 · " + title,
                  keep: false,
                })
              }
            >
              确认范围 <ArrowRight size={14} />
            </button>
          </div>
        )}
        <div className="row">
          <small>内置对照样例 · 不发给模型</small>
          <span className="grow" />
          <button className="soft" onClick={() => next(step + 1)}>
            都不喜欢
          </button>
          <button className="soft" onClick={() => next(step + 1)}>
            跳过
          </button>
        </div>
      </details>
    </section>
  );
}
