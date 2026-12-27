import { agents } from "./agents";
const order =
  "右鋭 鑫鎧 衛亭 城礫 釋弘 雨槐 炳漢 雁序 硯帛 盟煦 官儀 勇志 楷輒 貫成 峻欽 勁樺 茈菘 鴻罡 緻璞 裳婷 哨虞 哨騎 郡埕 辛符 崇役 鼎渝 彙靈 虹胤 陰嚎 鷹橡".split(
    " ",
  );
const legacy: Record<string, string> = {
  硯帛: "彥帛",
  勇志: "勇智",
  楷輒: "凱輒",
  右鋭: "右銳",
};
export const manifest = agents.map((a) => ({
  ...a,
  index: order.indexOf(a.name),
  aliases: [a.id, a.name, legacy[a.name]].filter(Boolean),
}));
