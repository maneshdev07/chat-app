import React, { useMemo, useState } from 'react';
import { Smile, Sticker, X } from 'lucide-react';

// Curated emoji set grouped by category (covers common messaging needs)
const EMOJI_CATEGORIES = [
  {
    name: 'Smileys',
    emojis: '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖'.split(' ')
  },
  {
    name: 'Gestures',
    emojis: '👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 💪 🦾 🖐️'.split(' ')
  },
  {
    name: 'Hearts & Symbols',
    emojis: '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ☮️ ✝️ ☪️ 🕉️ ☸️ ✡️ 🔯 🕎 ☯️ ☦️ 🛐 ⛎ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆔 ⚛️ 🉑 ☢️ ☣️ 📴 📳 🈶 🈚 🈸 🈺 🈷️ ✴️ 🆚 💮 🉐 ㊙️ ㊗️ 🈴 🈵 🈹 🈲 🅰️ 🅱️ 🆎 🆑 🅾️ 🆘 ❌ ⭕ 🛑 ⛔ 📛 🚫 💯 💢 ♨️ 🚷 🚯 🚳 🚱 🔞 📵 🚭 ❗ ❕ ❓ ❔ ‼️ ⁉️ 🔅 🔆 〽️ ⚠️ 🚸 🔱 ⚜️ 🔰 ♻️ ✅ 🈯 💹 ❇️ ✳️ ❎ 🌐 💠 Ⓜ️ 🌀 💤 🏧 🚾 ♿ 🅿️ 🛗 🈳 🈂️ 🛂 🛃 🛄 🛅 🚹 🚺 🚼 ⚧️ 🚻 🚮 🎦 📶 🈁 🔣 ℹ️ 🔤 🔡 🔠 🆖 🆗 🆙 🆒 🆕 🆓 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 🔢 #️⃣ *️⃣ ⏏️ ▶️ ⏸️ ⏯️ ⏹️ ⏺️ ⏭️ ⏮️ ⏩ ⏪ ⏫ ⏬ ◀️ 🔼 🔽 ➡️ ⬅️ ⬆️ ⬇️ ↗️ ↘️ ↙️ ↖️ ↕️ ↔️ ↪️ ↩️ ⤴️ ⤵️ 🔀 🔁 🔂 🔄 🔃 🎵 🎶 ➕ ➖ ➗ ✖️ 🟰 ♾️ 💲 💱 ™️ ©️ ®️ 〰️ ➰ ➿ 🔚 🔙 🔛 🔝 🔜 ✔️ ☑️ 🔘 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 🔺 🔻 🔸 🔹 🔶 🔷 🔳 🔲 ▪️ ▫️ ◾ ◽ ◼️ ◻️ 🟥 🟧 🟨 🟩 🟦 🟪 ⬛ ⬜ 🟫 🔈 🔇 🔉 🔊 🔔 🔕 📣 📢 👁‍🗨️ 💬 💭 🗯️ ♠️ ♣️ ♥️ ♦️ 🃏 🎴 🀄 🕐 🕑 🕒 🕓 🕔 🕕 🕖 🕗 🕘 🕙 🕚 🕛'.split(' ')
  },
  {
    name: 'Nature & Food',
    emojis: '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐻‍❄️ 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐒 🐔 🐧 🐦 🐤 🐣 🐥 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🪱 🐛 🦋 🐌 🐞 🐜 🪰 🪲 🪳 🦟 🦗 🕷️ 🦂 🐢 🐍 🦎 🦖 🦕 🐙 🦑 🦐 🦞 🦀 🐡 🐠 🐟 🐬 🐳 🐋 🦈 🐊 🐅 🐆 🦓 🦍 🦧 🦣 🐘 🦛 🦏 🐪 🐫 🦒 🦘 🦬 🐃 🐂 🐄 🐎 🐖 🐏 🐑 🦙 🐐 🦌 🐕 🐩 🦮 🐈 🪶 🐓 🦃 🦤 🦚 🦜 🦢 🦩 🕊️ 🐇 🦝 🦨 🦡 🦫 🦦 🦥 🐁 🐀 🦔 🐾 🐉 🐲 🌵 🎄 🌲 🌳 🌴 🪵 🌱 🌿 ☘️ 🍀 🎍 🪴 🎋 🍃 🍂 🍁 🍄 🐚 🪨 🌾 💐 🌷 🌹 🥀 🌺 🌸 🌼 🌻 🌞 🌝 🌛 🌜 🌚 🌕 🌖 🌗 🌘 🌑 🌒 🌓 🌔 🌙 🌎 🌍 🌏 🪐 💫 ⭐ 🌟 ✨ ⚡ ☄️ 💥 🔥 🌈 ☀️ 🌤️ ⛅ 🌥️ ☁️ 🌦️ 🌧️ ⛈️ 🌩️ 🌨️ ❄️ ☃️ ⛄ 🌬️ 💨 💧 💦 ☔ ☂️ 🌊 🌫️ 🎃 🎈 🎉 🎊 🎎 🎐 🎏 🎀 🪅 🎁 🔔 🔕 📯 🎇 🎆 🎭 🖼️ 🎨 🧵 🪡 🪢 👓 🕶️ 🥽 🥼 🦺 👔 👕 👖 🧣 🧤 🧥 🧦 👗 👘 👙 👚 👛 👜 👝 🛍️ 🎒 🩴 👞 👟 🥾 🥿 👠 👡 🩰 👢 👑 👒 🎩 🎓 🧢 ⛑️ 💄 💍 💎 🔇 🔈 🔉 🔊 📢 📣 📯 🔔 🔕 📻 📱 📲 💻 ⌨️ 🖥️ 🖨️ 🖱️ 🖲️ 🕹️ 🗜️ 💽 💾 💿 📀 📼 📷 📸 📹 🎥 📽️ 🎞️ 📞 ☎️ 📟 📠 📺 📻 🎙️ 🎚️ 🎛️ 🧭 ⏱️ ⏲️ ⏰ 🕰️ ⌛ ⏳ 📡 🔋 🪫 🔌 💻 🖥️ 🖨️ ⌨️ 🖱️ 🖲️ 🕹️ 🗜️ 💽 💾 💿 📀 📼 📷 📸 📹 🎥 📽️ 🎞️ 📞 ☎️ 📟 📠 📺 📻 🎙️ 🎚️ 🎛️ 🧭 ⏱️ ⏲️ ⏰ 🕰️ ⌛ ⏳ 📡 🔋 🪫 🔌 💻'.split(' ')
  }
];

// Big "sticker" emojis sent as oversized emoji messages
const STICKERS = '😂 🤣 😊 😍 🥰 😘 😎 🤩 🥳 😢 😭 😡 🤯 🥺 😴 🤔 🙏 👏 👍 👎 💪 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💯 🎉 🎊 ✨ 🔥 ⭐ 🌈 ☀️ 🌙 ☕ 🍕 🎂 ⚽ 🎮 🎵 🎬 🚀 💎 👑 🐱 🐶 🦄 🌸 🍀'.split(' ');

const EmojiStickerPanel = ({ onPick, onClose }) => {
  const [tab, setTab] = useState('emoji');
  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState(0);

  const filtered = useMemo(() => {
    if (tab === 'sticker') {
      return STICKERS.filter(s => !query || s.includes(query));
    }
    const all = EMOJI_CATEGORIES.flatMap(c => c.emojis);
    return all.filter(e => !query || e.includes(query));
  }, [tab, query]);

  const pick = (value) => {
    onPick?.(tab === 'sticker' ? { type: 'sticker', value } : { type: 'emoji', value });
    if (tab === 'emoji') return; // keep panel open for multiple emoji inserts
  };

  return (
    <div className="chat-panel">
      <div className="chat-panel-tabs">
        <button className={tab === 'emoji' ? 'active' : ''} onClick={() => { setTab('emoji'); setQuery(''); }}>
          <Smile size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />Emoji
        </button>
        <button className={tab === 'sticker' ? 'active' : ''} onClick={() => { setTab('sticker'); setQuery(''); }}>
          <Sticker size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />Stickers
        </button>
        <button className="chat-panel-close" onClick={onClose} aria-label="Close"><X size={15} /></button>
      </div>

      <div className="chat-panel-search">
        <input
          type="text"
          placeholder={tab === 'emoji' ? 'Search emoji…' : 'Search stickers…'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {tab === 'emoji' && !query && (
        <div className="chat-panel-cats">
          {EMOJI_CATEGORIES.map((c, i) => (
            <button
              key={c.name}
              className={i === activeCat ? 'active' : ''}
              title={c.name}
              onClick={() => setActiveCat(i)}
            >
              {c.emojis[0]}
            </button>
          ))}
        </div>
      )}

      <div className={`chat-panel-grid ${tab === 'sticker' ? 'sticker-grid' : ''}`}>
        {(tab === 'emoji' && !query ? EMOJI_CATEGORIES[activeCat].emojis : filtered).map((e, i) => (
          <button
            key={`${e}-${i}`}
            className={`chat-panel-item ${tab === 'sticker' ? 'sticker' : ''}`}
            onClick={() => pick(e)}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
};

export default EmojiStickerPanel;
