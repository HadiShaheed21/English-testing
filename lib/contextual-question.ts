export function assistanceQuestion(answer:string) {
  const text=answer.toLowerCase();
  if(/enikku|manasilayilla|malayalathil|onnu simple|എനിക്ക്|മനസ്സിലായില്ല|i don't understand|can you repeat/.test(text))return 'No problem. ലളിതമായി പറയാം: നിങ്ങളെക്കുറിച്ചും നിങ്ങൾ ചെയ്യുന്നതിനെക്കുറിച്ചും ഇംഗ്ലീഷിൽ കുറച്ച് പറയൂ. Please try in English.';
  return null;
}
export function contextualQuestion(answer:string) {
  const clean=answer.replace(/[\r\n]+/g,' ').replace(/[^\p{L}\p{N}\s,'-]/gu,'').trim().slice(0,120);
  return clean.length>8 ? `You mentioned “${clean}”. Could you tell me a little more about that?` : null;
}
