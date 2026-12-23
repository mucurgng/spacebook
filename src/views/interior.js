// Reusable scenery for the four room types. No API text is inserted into SVG.
function plant(x, y, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <ellipse rx="51" ry="8" fill="#243762" opacity=".13"/>
    <path fill="none" stroke="#165d59" stroke-width="4" d="M0-42q-8-91-49-121M0-44q26-84 54-85M0-44l6-159M0-51q-35-59-61-50"/>
    <path fill="#18786a" d="M-7-71q-89-1-71-50 47-3 71 50M5-91q-54-66-30-106 46 19 30 106M-14-95q-75-14-57-82 46 5 57 82"/>
    <path fill="#24a88a" d="M1-107q-15-113 40-117 18 49-40 117M13-83q9-94 72-69-6 60-72 69M-1-63q-28-65-84-39 39-3 84 39"/>
    <path fill="#0b6059" d="M0-51q14-52 73-53 2 41-73 53"/>
    <path fill="#fff8e4" d="M-36-59h72L28 0h-56z"/>
    <path fill="#ffb968" d="M-36-59h21l8 59h-21z"/><path fill="#ec894c" d="M-36-56h72v5h-72z"/>
  </g>`;
}

function chair(x, y, color, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="none" stroke="#183259" stroke-width="6" d="M-28-64-40 0M26-64 38 0M-12-63l-3 57M14-62l4 56"/>
    <rect x="-49" y="-79" width="98" height="19" rx="9" fill="#182f5a"/>
    <path d="M-50-118Q-54-143-28-143H32Q55-143 49-118L41-83Q39-65 21-65H-24Q-42-65-44-83Z" fill="${color}"/>
    <path d="M-42-132Q-30-74-16-72H30Q7-61-27-66Q-49-67-42-132" fill="#16295a" opacity=".14"/>
  </g>`;
}

function lamp(x, h) {
  return `<g transform="translate(${x} ${h})">
    <path stroke="#213956" stroke-width="3" d="M0-160V0"/>
    <circle r="13" fill="#fff6c4"/><path d="M-38 0q6-30 32-32v-8H6v8Q32-30 38 0Z" fill="#19365c"/>
    <path d="M-25-4q4-19 20-23" fill="none" stroke="#5b7a9e" stroke-width="4"/>
  </g>`;
}

function desk(meeting) {
  return `<g transform="translate(315 260)">
    <path d="M-154 0l-16 103M159 0l15 103M-127 0l-8 90M128 0l9 90" stroke="#203860" stroke-width="9"/>
    <path fill="#d48c51" d="M-194-8h388V5h-388z"/>
    <path fill="#ffd696" d="M-194-8l25-10h338l25 10z"/>
    ${meeting ? `
      <path fill="#446db9" d="M-104-13h71l13-45h-69z"/><path stroke="#142a54" stroke-width="4" d="M-103-13h105"/>
      <circle fill="#fff" cx="-62" cy="-35" r="4"/>
      <path fill="#fcfaf4" d="M51-14l-2-22h24l-2 22Z"/><circle cx="73" cy="-27" r="7" fill="none" stroke="#fcfaf4" stroke-width="3"/>
      <path stroke="#254575" stroke-width="4" d="M83-13h43"/>
    ` : `
      <path d="M-9-23V-12M-38-12h58" stroke="#283854" stroke-width="7"/>
      <rect x="-89" y="-127" width="160" height="100" rx="6" fill="#142d59"/>
      <rect x="-83" y="-121" width="148" height="86" rx="3" fill="#477bf1"/>
      <path d="M-83-63q53-81 100-28T65-70v35H-83Z" fill="#96c5ff"/>
      <path d="M-83-47q52 24 100-42Q46-122 65-103v68H-83Z" fill="#2853c2"/>
      <path fill="#fa7745" d="M-149-37h25l-3 24h-19z"/><circle cx="-124" cy="-27" r="8" fill="none" stroke="#fa7745" stroke-width="4"/>
      <path d="M97-13h53m-25 0 37-54-46-36" stroke="#203860" stroke-width="5" fill="none"/>
      <circle cx="160" cy="-68" r="6" fill="#38578c"/>
      <path d="M122-101q-21-14-34 17l41 12q4-16-7-29" fill="#f18c47"/>
    `}
  </g>`;
}

export function interior(type, zone = 0) {
  const meeting = type === 'meeting' || type === 'hall';
  const hall = type === 'hall';
  const theme = ['#3469dd', '#008c87', '#5962b9', '#d75d3e', '#2c735b'][zone % 5];
  const wall = ['#deecfc', '#d4eee9', '#e5e7ff', '#ffebd7', '#e2f1e0'][zone % 5];
  return `<svg class="interior" viewBox="0 0 640 400" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <path fill="${wall}" d="M0 0h640v400H0z"/>
    <path fill="#fff" opacity=".34" d="M0 0h515L0 353Z"/>
    <path fill="#fff9ec" d="M34 39h331v267H34z"/>
    <path fill="#b9dffc" d="M43 47h313v249H43z"/>
    <circle cx="114" cy="110" r="44" fill="#ffcf7f"/>
    <path fill="#f8fdff" d="M183 111q12-17 26-11 14-29 42-10 38-5 45 21ZM60 155q7-10 24-10 18-28 45-8 24-2 32 18Z"/>
    <path fill="#a0c3e5" d="M43 214h23v-30h44v24h30v-51h36v26h62v-41h48v46h70v108H43Z"/>
    <path fill="#82acd3" d="M43 234h45v-28h46v33h43v-42h41v14h82v-54h35v77h21v62H43Z"/>
    <path stroke="#e0f5ff" stroke-width="5" stroke-dasharray="6 9" d="M102 217v59M115 217v59M313 170v53M325 170v53M253 154v45M264 154v45"/>
    <path stroke="#fffef8" stroke-width="8" d="M147 43v259M252 43v259M43 179h313"/>
    <path fill="#adc4da" d="M29 302h340v8H29z"/>
    <path fill="#c1d7ee" d="M0 329h640v71H0z"/>
    <path fill="#fff9e6" opacity=".63" d="M58 329h299l-103 71H0v-33z"/>
    <path fill="#173459" opacity=".13" d="M22 370l103-31h444l50 31-95 13H136Z"/>
    ${hall ? `<rect x="373" y="49" width="233" height="150" fill="#fbfcf5" stroke="#29466c" stroke-width="6"/>
      <path fill="none" stroke="${theme}" stroke-width="6" d="M409 157l45-37 34 11 72-52m-30 0h30v27"/>` : `
      <path d="M437 65h126v129H437Z" fill="#fffaf1" stroke="#233e69" stroke-width="6"/>
      <circle cx="527" cy="104" r="20" fill="#ffa34f"/>
      <path d="M448 182v-44q48-58 80 44" fill="${theme}"/>
      <path d="M476 182q28-60 76-49v49Z" fill="#168c81"/>`}
    ${lamp(200, 71)}${meeting ? lamp(321, 93) : ''}
    ${meeting ? chair(204, 343, '#f58d4b', .94) + chair(337, 343, theme, .94) + chair(458, 343, '#f58d4b', .94) : ''}
    ${hall ? chair(87, 367, theme, .83) : plant(77, 365, .88)}
    ${desk(meeting)}
    ${meeting ? chair(231, 382, theme) + chair(403, 382, theme) : chair(319, 382, theme, 1.15)}
    ${type === 'office' ? chair(509, 382, '#f58d4b', .92) : ''}
    ${hall ? chair(553, 367, theme, .83) : plant(575, 363, type === 'office' ? .58 : 1.03)}
  </svg>`;
}

export function illustrate(element, room) {
  element.innerHTML = interior(room.type, Math.floor((room.id - 1) / 4));
}
