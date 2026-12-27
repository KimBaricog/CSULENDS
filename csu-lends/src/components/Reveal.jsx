import { Children } from "react";
import useReveal from "../hooks/useReveal";
import ShowMore from "./ShowMore";

// Wraps a list so only the first batch is drawn; more appear as the student scrolls.
//   <Reveal as="ul" className="my-list" step={10} resetKey={tab}>{items.map(...)}</Reveal>
// auto={false}: more appear only when the student taps the button, not on scroll.
// as: the list's own element (div, ul...). Any other props go on that element.
export default function Reveal({ as: Tag = "div", step = 10, resetKey, noun, ahead, auto = true, children, ...rest }) {
  const list = Children.toArray(children);
  const reveal = useReveal(list.length, { step, resetKey, ahead });
  return (
    <>
      <Tag {...rest}>{list.slice(0, reveal.limit)}</Tag>
      <ShowMore reveal={reveal} noun={noun} auto={auto} />
    </>
  );
}
