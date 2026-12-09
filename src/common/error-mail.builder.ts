import {escapeHtml, loadTemplate, renderTemplate} from './html.util';

/**
 * Bouwt een HTML e-mail voor foutmeldingen met een titel en inhoud.
 * {TITEL} en {INHOUD} zijn placeholders in de template error-email.html.
 * De titel is platte tekst en wordt ge-escaped. De inhoud is HTML: de aanroeper escapet zelf de gegevens die
 * erin staan (escapeHtml, of nl2br voor tekst met regeleinden).
 */
export function buildEmailErrorHtml(titel: string, inhoudHtml: string): string {
      return renderTemplate(loadTemplate('error-email.html'), { TITEL: escapeHtml(titel), INHOUD: inhoudHtml });
}
