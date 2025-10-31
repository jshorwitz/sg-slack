export function cleanSlackText(str: string): string {
  if (!str) return '';
  
  let cleaned = str;
  
  cleaned = cleaned.replace(/<@[UW][A-Z0-9]+(\|[^>]+)?>/g, (match) => {
    const parts = match.match(/<@[UW][A-Z0-9]+\|([^>]+)>/);
    return parts ? `@${parts[1]}` : '';
  });
  
  cleaned = cleaned.replace(/<#C[A-Z0-9]+\|([^>]+)>/g, '#$1');
  
  cleaned = cleaned.replace(/<(https?:\/\/[^|>]+)\|([^>]+)>/g, '$2');
  cleaned = cleaned.replace(/<(https?:\/\/[^>]+)>/g, '$1');
  
  cleaned = cleaned.replace(/&amp;/g, '&');
  cleaned = cleaned.replace(/&lt;/g, '<');
  cleaned = cleaned.replace(/&gt;/g, '>');
  
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  
  return cleaned;
}
