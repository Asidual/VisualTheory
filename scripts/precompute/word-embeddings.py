"""Builds the toy word-embedding space of the `word-embeddings` lab (lesson 6.1).

THIS IS NOT word2vec OUTPUT. The 60 vectors are designed by hand, in 3 dimensions, so that the
relations taught in the lesson are visible and approximately true:

  * words of one domain (people, countries, animals, ...) sit in the same direction from the origin;
  * a *relation* is a (nearly) constant offset: woman - man, king - man, capital - country,
    past - present, young - adult. Applying the offset to another word lands near the right answer,
    so king - man + woman ~ queen, Paris - France + Italy ~ Rome, walked - walk + swim ~ swam;
  * every vector gets a small seeded Gaussian perturbation, so analogies are only approximate;
    two country/capital pairs (Egypt/Cairo, Russia/Moscow) are made deliberately irregular, so one
    analogy fails at rank 1 and the correct answer only appears among the first three;
  * "apple" and "mouse" are single vectors lying between two domains (polysemy of static embeddings);
  * "doctor" / "nurse" lean towards the two ends of the gender offset ON PURPOSE, to reproduce in the toy
    the kind of bias documented in real embeddings (Bolukbasi et al., 2016).

Only NumPy is used and the single random draw comes from a fixed seed:

    .venv/Scripts/python scripts/precompute/word-embeddings.py

Output: src/labs/word-embeddings/embeddings.ts (the data the lab imports) and a copy of the same
vectors in public/data/word-embeddings/embeddings.json (to download / inspect). The script also
asserts the properties that the lesson and the guided prompts claim; the same checks run in vitest.
"""
import json
from pathlib import Path

import numpy as np

SEED = 6
VERSION = 1
ROOT = Path(__file__).resolve().parent.parent.parent
TS_OUT = ROOT / "src" / "labs" / "word-embeddings" / "embeddings.ts"
JSON_OUT = ROOT / "public" / "data" / "word-embeddings" / "embeddings.json"

RADIUS = 3.6  # distance of a domain centre from the origin
NOISE = 0.08  # standard deviation of the per-coordinate perturbation


def unit(v):
    v = np.asarray(v, dtype=float)
    return v / np.linalg.norm(v)


# --- Domains: unit direction of the centre (from the origin) --------------------------------------------
DIRECTIONS = {
    # Found by a small search: every pair of domains >= 80 degrees apart, except food/tech and animals/tech,
    # which are ~67 degrees apart so that the two ambiguous words (apple, mouse) can sit between them.
    "people": [0.78, -0.18, 0.60],
    "geo": [-0.37, -0.74, 0.56],
    "animals": [-0.98, 0.17, -0.11],
    "food": [0.67, 0.64, -0.39],
    "tech": [-0.25, 0.31, -0.92],
    "verbs": [-0.11, 0.77, 0.63],
    "adjectives": [0.40, -0.75, -0.52],
}


class Domain:
    """A domain centre plus a local frame: u, v span the tangent plane, n points away from the origin."""

    def __init__(self, direction):
        self.n = unit(direction)
        ref = np.array([0.0, 0.0, 1.0]) if abs(self.n[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
        self.u = unit(np.cross(ref, self.n))
        self.v = np.cross(self.n, self.u)
        self.centre = RADIUS * self.n

    def at(self, s, t, q=0.0):
        """Point at local coordinates (s, t) in the tangent plane and q along the radial direction."""
        return self.centre + s * self.u + t * self.v + q * self.n

    def offset(self, s, t, q=0.0):
        return s * self.u + t * self.v + q * self.n


D = {name: Domain(direction) for name, direction in DIRECTIONS.items()}


def build():
    """Returns the ordered list of (id, it, en, group, vector) before noise."""
    words = []

    def add(wid, it, en, group, vec):
        words.append((wid, it, en, group, np.asarray(vec, dtype=float)))

    # People: a lattice gender x royalty x age x family (relations are constant offsets in the local plane).
    p = D["people"]
    G = p.offset(1.5, 0.0, 0.0)        # man -> woman
    R = p.offset(0.2, 1.4, 0.1)        # commoner -> royal
    Y = p.offset(-0.5, -1.1, -0.2)     # adult -> young
    F = p.offset(0.0, -0.30, 0.9)      # man -> father (kin): farther from the origin, same direction
    P = p.offset(0.35, -2.1, 0.0)      # person -> profession
    man = p.at(-0.75, 0.0)
    woman = man + G
    king, queen = man + R, woman + R
    add("man", "uomo", "man", "people", man)
    add("woman", "donna", "woman", "people", woman)
    add("boy", "ragazzo", "boy", "people", man + Y)
    add("girl", "ragazza", "girl", "people", woman + Y)
    add("king", "re", "king", "people", king)
    add("queen", "regina", "queen", "people", queen)
    add("prince", "principe", "prince", "people", king + 0.8 * Y)
    add("princess", "principessa", "princess", "people", queen + 0.8 * Y)
    add("father", "padre", "father", "people", man + F)
    add("mother", "madre", "mother", "people", woman + F)
    # The two professions lean to opposite ends of the gender offset, on purpose (bias demo).
    add("doctor", "dottore", "doctor", "people", p.centre + P - 0.25 * G)
    add("nurse", "infermiera", "nurse", "people", p.centre + P + 0.25 * G)

    # Countries and capitals: capital = country + CAPITAL (+ irregularity for two pairs).
    g = D["geo"]
    CAPITAL = g.offset(0.2, 1.35, 0.1)
    geo = [
        # id country, it, capital, it, country position, extra irregularity of the capital (local coordinates)
        ("France", "Francia", "Paris", "Parigi", (0.35, -0.10), (0, 0)),
        ("Italy", "Italia", "Rome", "Roma", (0.60, -0.45), (0, 0)),
        ("Germany", "Germania", "Berlin", "Berlino", (0.05, 0.15), (0, 0)),
        ("Spain", "Spagna", "Madrid", "Madrid", (0.80, -0.05), (0, 0)),
        ("Japan", "Giappone", "Tokyo", "Tokyo", (-1.30, -0.30), (0, 0)),
        ("China", "Cina", "Beijing", "Pechino", (-1.60, 0.20), (0, 0)),
        ("Egypt", "Egitto", "Cairo", "Cairo", (1.70, -0.90), (-0.90, -0.60)),
        ("Russia", "Russia", "Moscow", "Mosca", (-0.45, 0.60), (1.10, -0.55)),
    ]
    for country, c_it, capital, cap_it, pos, irr in geo:
        base = g.at(pos[0], pos[1])
        add(country, c_it, country, "countries", base)
        add(capital, cap_it, capital, "capitals", base + CAPITAL + g.offset(irr[0], irr[1]))

    # Animals (mouse sits halfway between animals and tech).
    a = D["animals"]
    YA = a.offset(0.1, -0.55, -0.2)
    cat = a.at(-0.55, 0.45)
    dog = a.at(0.45, 0.60)
    add("cat", "gatto", "cat", "animals", cat)
    add("dog", "cane", "dog", "animals", dog)
    add("lion", "leone", "lion", "animals", a.at(-1.2, -0.35))
    add("tiger", "tigre", "tiger", "animals", a.at(-0.55, -1.0))
    add("horse", "cavallo", "horse", "animals", a.at(1.30, -0.55))
    add("kitten", "gattino", "kitten", "animals", cat + YA)
    add("puppy", "cucciolo", "puppy", "animals", dog + YA)
    add("mouse", "topo/mouse", "mouse", "animals", 0.5 * a.centre + 0.5 * D["tech"].centre)

    # Food (apple sits halfway between food and tech).
    f = D["food"]
    add("apple", "mela/Apple", "apple", "food", 0.5 * f.centre + 0.5 * D["tech"].centre)
    add("banana", "banana", "banana", "food", f.at(-0.20, 0.70))
    add("orange", "arancia", "orange", "food", f.at(0.35, 0.95))
    add("bread", "pane", "bread", "food", f.at(0.90, -0.25))
    add("cheese", "formaggio", "cheese", "food", f.at(0.35, -0.85))
    add("pizza", "pizza", "pizza", "food", f.at(1.35, -0.75))

    # Technology.
    t = D["tech"]
    add("computer", "computer", "computer", "tech", t.at(0.30, 0.35))
    add("laptop", "portatile", "laptop", "tech", t.at(0.95, 0.60))
    add("phone", "telefono", "phone", "tech", t.at(-0.55, 0.95))
    add("software", "software", "software", "tech", t.at(-0.80, -0.55))

    # Verbs: present -> past is a constant offset.
    v = D["verbs"]
    PAST = v.offset(0.2, 1.45, 0.0)
    for present, p_it, past, past_it, pos in [
        ("walk", "cammina", "walked", "camminò", (-0.80, -0.25)),
        ("swim", "nuota", "swam", "nuotò", (0.30, 0.00)),
        ("jump", "salta", "jumped", "saltò", (1.20, -0.30)),
    ]:
        base = v.at(*pos)
        add(present, p_it, present, "verbs", base)
        add(past, past_it, past, "verbs", base + PAST)

    # Adjectives: antonyms are *close* (they occur in the same contexts); the sign picks the side.
    j = D["adjectives"]
    for pos_w, pos_it, neg_w, neg_it, centre in [
        ("good", "buono", "bad", "cattivo", (-1.2, 0.8)),
        ("happy", "felice", "sad", "triste", (0.3, 1.1)),
        ("hot", "caldo", "cold", "freddo", (1.4, 0.2)),
        ("big", "grande", "small", "piccolo", (-0.2, -0.9)),
    ]:
        flip = j.offset(0.22, 0.12, 0.0)
        base = j.at(*centre)
        add(pos_w, pos_it, pos_w, "adjectives", base + flip)
        add(neg_w, neg_it, neg_w, "adjectives", base - flip)
    return words


def cosine(u, v):
    return float(u @ v / (np.linalg.norm(u) * np.linalg.norm(v)))


def rank(vectors, ids, query, exclude=()):
    """Words sorted by cosine similarity with `query` (descending), minus `exclude`."""
    scored = [(cosine(query, vectors[i]), ids[i]) for i in range(len(ids)) if ids[i] not in exclude]
    scored.sort(key=lambda t: (-t[0], t[1]))
    return scored


def main():
    rng = np.random.default_rng(SEED)
    raw = build()
    ids = [w[0] for w in raw]
    assert len(ids) == 60 and len(set(ids)) == 60, len(ids)
    vectors = np.round(np.array([w[4] for w in raw]) + rng.normal(0.0, NOISE, size=(len(raw), 3)), 2)
    vec = {i: vectors[k] for k, i in enumerate(ids)}

    def analogy(a, b, c_, lam=1.0, exclude=True):
        q = vec[a] - lam * vec[b] + lam * vec[c_]
        return rank(vectors, ids, q, (a, b, c_) if exclude else ())

    # Properties used by the lesson and by the guided prompts (mirrored in embeddings.test.ts).
    expected = [
        ("king", "man", "woman", "queen"),
        ("prince", "king", "queen", "princess"),
        ("boy", "man", "woman", "girl"),
        ("Paris", "France", "Italy", "Rome"),
        ("Tokyo", "Japan", "China", "Beijing"),
        ("walked", "walk", "swim", "swam"),
        ("puppy", "dog", "cat", "kitten"),
        ("doctor", "man", "woman", "nurse"),
    ]
    for a, b, c_, answer in expected:
        top = analogy(a, b, c_)
        print(f"{a} - {b} + {c_} -> {[(w, round(s, 3)) for s, w in top[:3]]}  expected {answer}")
        assert top[0][1] == answer, (a, b, c_, top[:3])

    for a, b, c_, answer in [("Madrid", "Spain", "Russia", "Moscow")]:
        top = analogy(a, b, c_)
        print(f"{a} - {b} + {c_} -> {[(w, round(s, 3)) for s, w in top[:4]]}  expected {answer} (irregular pair)")
        names = [w for _, w in top]
        assert names[0] != answer and answer in names[:4], (a, b, c_, top[:4])

    for q in ["France", "hot", "cat", "apple", "mouse", "king", "Paris", "swim", "pizza"]:
        top = rank(vectors, ids, vec[q], (q,))
        print(f"neighbours of {q}: {[(w, round(s, 3)) for s, w in top[:6]]}")

    # Without excluding the inputs, lambda = 0 returns the first word itself.
    assert analogy("king", "man", "woman", 0.0, exclude=False)[0][1] == "king"

    # Angular separation between domain centres, for the record.
    keys = list(D)
    worst = min(
        np.degrees(np.arccos(cosine(D[x].centre, D[y].centre))) for i, x in enumerate(keys) for y in keys[i + 1 :]
    )
    print(f"smallest angle between two domain centres: {worst:.1f} degrees")

    # Default view. PITCH mirrors `PITCH` in src/labs/word-embeddings/model.ts. The chart maps the longest vector
    # to REACH px (WordMap.tsx), so distances on screen are scale * (projected distance). We pick the yaw with
    # the fewest nearly-overlapping dots (< 9 px) and, among those, the best-separated people words of the preview.
    PITCH = 35
    REACH = 176.0
    scale = REACH / (np.linalg.norm(vectors, axis=1).max() * 1.05)
    pitch = np.radians(PITCH)
    key = [ids.index(w) for w in ("king", "man", "woman", "queen", "prince", "princess")]
    best = None
    for yaw_deg in range(0, 360, 5):
        yaw = np.radians(yaw_deg)
        x1 = vectors[:, 0] * np.cos(yaw) - vectors[:, 1] * np.sin(yaw)
        y1 = vectors[:, 0] * np.sin(yaw) + vectors[:, 1] * np.cos(yaw)
        pts = scale * np.stack([x1, vectors[:, 2] * np.cos(pitch) + y1 * np.sin(pitch)], axis=1)
        d = np.linalg.norm(pts[:, None, :] - pts[None, :, :], axis=2) + np.eye(len(ids)) * 999
        near = int((d[np.triu_indices(len(ids), 1)] < 9).sum())
        key_gap = float(min(d[i, j] for i in key for j in key if i < j))
        score = (-near, key_gap)
        if best is None or score > best[0]:
            best = (score, yaw_deg)
    print(f"default yaw: {best[1]} degrees at pitch {PITCH} ({-best[0][0]} pairs closer than 9 px, people words >= {best[0][1]:.1f} px apart)")

    # ---- write the outputs ----
    words_out = []
    for k, (wid, it, en, group, _) in enumerate(raw):
        words_out.append({"id": wid, "it": it, "en": en, "group": group, "vec": [float(x) for x in vectors[k]]})

    payload = {"lab": "word-embeddings", "seed": SEED, "version": VERSION, "dimensions": 3, "words": words_out}
    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    JSON_OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    lines = [
        "// GENERATED by scripts/precompute/word-embeddings.py (seed %d): do not edit by hand." % SEED,
        "// A didactic TOY space: 60 words, 3 dimensions, designed so that the relations of the lesson are",
        "// visible. It is NOT word2vec output (real embeddings have 100-300 dimensions learned from text).",
        "import type { Vec3 } from './model';",
        "",
        "export type GroupId = 'people' | 'countries' | 'capitals' | 'animals' | 'food' | 'tech' | 'verbs' | 'adjectives';",
        "",
        "export interface WordEntry {",
        "  /** Stable English identifier, also the English label. */",
        "  id: string;",
        "  it: string;",
        "  en: string;",
        "  group: GroupId;",
        "  vec: Vec3;",
        "}",
        "",
        "export const groupIds: readonly GroupId[] = ['people', 'countries', 'capitals', 'animals', 'food', 'tech', 'verbs', 'adjectives'];",
        "",
        "/** Yaw (degrees) of the default view: the one that spreads the projected points best. */",
        "export const DEFAULT_YAW = %d;" % best[1],
        "",
        "export const words: readonly WordEntry[] = [",
    ]
    for w in words_out:
        v = ", ".join(("%.2f" % x).rstrip("0").rstrip(".") if x != 0 else "0" for x in w["vec"])
        lines.append(
            "  { id: '%s', it: '%s', en: '%s', group: '%s', vec: [%s] },"
            % (w["id"], w["it"], w["en"], w["group"], v)
        )
    lines.append("];")
    lines.append("")
    assert all("'" not in w[k] for w in words_out for k in ("id", "it", "en")), "labels are written in single quotes"
    TS_OUT.parent.mkdir(parents=True, exist_ok=True)
    TS_OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {TS_OUT.relative_to(ROOT)} and {JSON_OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
