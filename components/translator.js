const americanOnly = require('./american-only.js');
const americanToBritishSpelling = require('./american-to-british-spelling.js');
const americanToBritishTitles = require('./american-to-british-titles.js');
const britishOnly = require('./british-only.js');

class Translator {
  constructor() {
    this.americanToBritish = {
      ...americanOnly,
      ...americanToBritishSpelling
    };

    this.britishToAmerican = Object.entries(this.americanToBritish).reduce((acc, [american, british]) => {
      acc[british.toLowerCase()] = american;
      return acc;
    }, {});

    Object.entries(britishOnly).forEach(([british, american]) => {
      this.britishToAmerican[british.toLowerCase()] = american;
    });

    this.americanTitles = americanToBritishTitles;
    this.britishTitles = Object.entries(americanToBritishTitles).reduce((acc, [american, british]) => {
      acc[british] = american;
      return acc;
    }, {});
  }

  escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  preserveCase(source, replacement) {
    if (source === source.toUpperCase()) {
      return replacement.toUpperCase();
    }

    if (source[0] === source[0].toUpperCase()) {
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }

    return replacement;
  }

  buildTermMatches(text, dictionary) {
    const keys = Object.keys(dictionary).sort((a, b) => b.length - a.length);
    const matches = [];

    keys.forEach((key) => {
      const regex = new RegExp(`(^|[^A-Za-z])(${this.escapeRegExp(key)})(?=[^A-Za-z]|$)`, 'gi');
      let found;

      while ((found = regex.exec(text)) !== null) {
        const original = found[2];
        const start = found.index + found[1].length;
        matches.push({
          start,
          end: start + original.length,
          replacement: this.preserveCase(original, dictionary[key])
        });
      }
    });

    return matches;
  }

  buildTitleMatches(text, titles) {
    const keys = Object.keys(titles).sort((a, b) => b.length - a.length);
    const matches = [];

    keys.forEach((key) => {
      const regex = new RegExp(`(^|\\s)(${this.escapeRegExp(key)})(?=\\s)`, 'gi');
      let found;

      while ((found = regex.exec(text)) !== null) {
        const original = found[2];
        const start = found.index + found[1].length;
        const replacement = original[0] === original[0].toUpperCase()
          ? titles[key].charAt(0).toUpperCase() + titles[key].slice(1)
          : titles[key];

        matches.push({
          start,
          end: start + original.length,
          replacement
        });
      }
    });

    return matches;
  }

  buildTimeMatches(text, locale) {
    const regex = locale === 'american-to-british'
      ? /\b(\d{1,2}):(\d{2})\b/g
      : /\b(\d{1,2})\.(\d{2})\b/g;
    const matches = [];
    let found;

    while ((found = regex.exec(text)) !== null) {
      matches.push({
        start: found.index,
        end: found.index + found[0].length,
        replacement: locale === 'american-to-british'
          ? `${found[1]}.${found[2]}`
          : `${found[1]}:${found[2]}`
      });
    }

    return matches;
  }

  applyMatches(text, matches) {
    if (matches.length === 0) {
      return 'Everything looks good to me!';
    }

    const filtered = matches
      .sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start))
      .filter((match, index, list) => {
        if (index === 0) {
          return true;
        }

        return match.start >= list[index - 1].end;
      });

    let result = '';
    let currentIndex = 0;

    filtered.forEach((match) => {
      result += text.slice(currentIndex, match.start);
      result += `<span class="highlight">${match.replacement}</span>`;
      currentIndex = match.end;
    });

    result += text.slice(currentIndex);
    return result;
  }

  translate(text, locale) {
    let matches = [];

    if (locale === 'american-to-british') {
      matches = [
        ...this.buildTermMatches(text, this.americanToBritish),
        ...this.buildTitleMatches(text, this.americanTitles),
        ...this.buildTimeMatches(text, locale)
      ];
    }

    if (locale === 'british-to-american') {
      matches = [
        ...this.buildTermMatches(text, this.britishToAmerican),
        ...this.buildTitleMatches(text, this.britishTitles),
        ...this.buildTimeMatches(text, locale)
      ];
    }

    return this.applyMatches(text, matches);
  }
}

module.exports = Translator;
