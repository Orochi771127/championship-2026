// Art-space rectangles in pixels (left, top, width, height). No images are
// requested by the catalogue. Only the current insert opens one orientation.
const base = "assets/production/story/stills/events/";
function frame(name, layers, text, tip) {
  const lamps = name.startsWith("lights-");
  return {
    base: base + name + ".webp", size: name.endsWith("-wide") ? [1920,1080] : [1080,1920],
    layers: layers.map(([id,...rect]) => ({
      id, rect, file: base + "layers/" + (lamps ? name + "-" : "") + id + ".webp"
    })),
    text, tip
  };
}

export const EVENT_FRAMES = Object.freeze({
  knot: {
    portrait: frame("knot-portrait", [], {}),
    wide: frame("knot-wide", [], {})
  },
  candy: {
    portrait: frame("candy-portrait", [["sweet",356,989,323,127]], {}),
    wide: frame("candy-wide", [["sweet",1098,550,180,72]], {})
  },
  crown: {
    portrait: frame("crown-portrait", [["diadem",311,705,400,229]], {}, [534,1018,488,506]),
    wide: frame("crown-wide", [["diadem",825,194,368,211]], {}, [1036,508,634,346])
  },
  cover: {
    portrait: frame("cover-portrait", [["tag",667,923,301,105],["claw",0,807,550,288]], {"tag":[749,944,190,64]}),
    wide: frame("cover-wide", [["tag",1132,550,312,109],["claw",0,309,923,482]], {"tag":[1219,571,203,67]})
  },
  stranger: {
    portrait: frame("stranger-portrait", [], {"bandage":[290,946,397,110],"screen":[261,250,574,173]}),
    wide: frame("stranger-wide", [], {"bandage":[446,544,477,108],"screen":[1068,208,603,173]})
  },
  writing: {
    portrait: frame("writing-portrait", [["gauze",47,811,993,301]], {"bandage":[168,866,772,175],"insideLeft":[169,880,350,149],"insideRight":[535,880,400,149],"outside":[127,854,830,200]}),
    wide: frame("writing-wide", [["gauze",352,404,1199,340]], {"bandage":[493,464,916,205],"insideLeft":[493,474,414,178],"insideRight":[925,474,484,178],"outside":[458,450,975,232]})
  },
  lights: {
    portrait: frame("lights-portrait", [["entrance",222,37,636,279],["roots",0,116,434,754],["steps",268,135,544,697],["foot",624,131,456,705],["shield",0,602,598,1110],["far",411,601,669,1120]], {}),
    wide: frame("lights-wide", [["entrance",548,0,824,256],["roots",0,54,515,992],["steps",279,75,600,949],["foot",665,111,628,947],["shield",1048,64,598,966],["far",1392,73,528,997]], {})
  },
  signed: {
    portrait: frame("signed-portrait", [["pen",530,512,450,453]], {"tamer":[169,854,326,188],"partner":[559,853,324,192],"overflow":[485,773,423,347],"starDoodle":[915,889,38,41]}, [533,962]),
    wide: frame("signed-wide", [["pen",952,88,361,363]], {"tamer":[706,394,219,120],"partner":[976,394,215,120],"overflow":[914,337,299,233],"starDoodle":[1213,412,34,34]}, [955,449])
  },
  ming: {
    portrait: frame("ming-portrait", [["sun",312,1281,210,259],["moon",506,1281,210,259]], {"sun":[346,1345,144,140],"moon":[540,1345,144,140]}),
    wide: frame("ming-wide", [["sun",798,714,155,164],["moon",940,714,155,164]], {"sun":[825,762,104,88],"moon":[967,762,104,88]})
  }
});

export function eventFrame(id, wide, guideForm) {
  const orientation = wide ? "wide" : "portrait";
  const shot = EVENT_FRAMES[id][orientation];
  if (id === "crown") return { ...shot, base: base + "sand-" + orientation + ".webp" };
  if (id === "ming" && guideForm !== "catgirl") return { ...shot, base: base + "paws-" + orientation + ".webp" };
  return shot;
}
