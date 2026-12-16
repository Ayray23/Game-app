// Only a room code can become a link. Never navigate to URLs supplied in DMs.
export const invitation = (code,game) => 'Join my '+(game==='pool'?'8-Ball Pool':game==='connect4'?'Connect Four':'X and O')+' game! Room ' + code;
export function invitedRoom(text) {
  return /^Join my (?:X and O|Connect Four|8-Ball Pool) game! Room ([A-Z0-9]{6})$/.exec(text)?.[1];
}
export const invitePath = game => game==='pool'?'/pool?room=':game==='connect4'?'/connect-four?room=':'/tictactoeonline?room=';
