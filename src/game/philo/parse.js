// Reads the philosophy text format used in this folder. One line per field:
//   @ id | Name | who | when             a school; then O: overview paragraphs, I: key ideas
//   # Title | Source                      a lesson; then > intro, ? question, S: summary, T: text paragraphs,
//                                          N: note about the text, K: term = meaning, P: use it today,
//                                          Q: question | right | wrong | wrong | why
export function parseSchools(src) {
  const schools = [];
  let s = null;
  let l = null;
  for (const raw of src.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("@ ")) {
      const [id, name, who, when] = line.slice(2).split("|").map((x) => x.trim());
      s = { id, name, who, when, overview: [], ideas: [], lessons: [] };
      l = null;
      schools.push(s);
    } else if (line.startsWith("# ")) {
      const [title, source] = line.slice(2).split("|").map((x) => x.trim());
      l = { title, source, intro: "", question: "", summary: "", text: [], note: "", terms: [], practice: "", quiz: [] };
      s.lessons.push(l);
    } else {
      const tag = line.slice(0, 2);
      const v = line.slice(2).trim();
      if (!l) {
        if (tag === "O:") s.overview.push(v);
        else if (tag === "I:") s.ideas.push(v);
        continue;
      }
      if (tag === "> ") l.intro = line.slice(2).trim();
      else if (tag === "? ") l.question = line.slice(2).trim();
      else if (tag === "S:") l.summary = v;
      else if (tag === "T:") l.text.push(v);
      else if (tag === "N:") l.note = v;
      else if (tag === "P:") l.practice = v;
      else if (tag === "K:") { const i = v.indexOf("="); l.terms.push([v.slice(0, i).trim(), v.slice(i + 1).trim()]); }
      else if (tag === "Q:") { const [q, right, ...rest] = v.split("|").map((x) => x.trim()); const why = rest.pop(); l.quiz.push({ q, right, wrong: rest, why }); }
    }
  }
  return schools;
}

// The deeper layer (philo/deep.js): "% schoolId", then D: W: U: R: F: X: lines, and H: Name | dates | how they thought.
export function parseDeep(src, schools) {
  const byId = Object.fromEntries(schools.map((s) => [s.id, s]));
  let s = null;
  for (const raw of src.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("% ")) {
      s = byId[line.slice(2).trim()] ?? null;
      if (s) Object.assign(s, { define: [], whenHelps: [], why: [], use: [], ask: [], thinkers: [], myths: [] });
      continue;
    }
    if (!s) continue;
    const tag = line.slice(0, 2);
    const v = line.slice(2).trim();
    if (tag === "D:") s.define.push(v);
    else if (tag === "F:") s.whenHelps.push(v);
    else if (tag === "W:") s.why.push(v);
    else if (tag === "U:") s.use.push(v);
    else if (tag === "R:") s.ask.push(v);
    else if (tag === "X:") s.myths.push(v);
    else if (tag === "H:") { const [name, when, how] = v.split("|").map((x) => x.trim()); s.thinkers.push({ name, when, how, school: s.id }); }
  }
  return schools;
}
