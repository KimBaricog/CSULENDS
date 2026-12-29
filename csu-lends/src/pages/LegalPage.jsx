import { useEffect } from "react";
import { Link } from "react-router-dom";
import AppHeader from "../components/AppHeader";
import { LEGAL_DOCS } from "../lib/legal";
import { POLICIES } from "../lib/policies";
import "./style/legal.css";

function Block({ block }) {
  if (typeof block === "string") return <p>{block}</p>;

  if (block.list) {
    return (
      <ul>
        {block.list.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }

  if (block.table) {
    return (
      <div className="legal-table-wrap">
        <table className="legal-table">
          <thead>
            <tr>
              {block.table.head.map((cell) => (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th key={cell} scope="row">
                      <code>{cell}</code>
                    </th>
                  ) : (
                    <td key={cell} data-label={block.table.head[index]}>
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (block.houseRules) {
    return POLICIES.map((rule) => (
      <div key={rule.id} className="legal-rule">
        <h3>{rule.title}</h3>
        <ul>
          {rule.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
    ));
  }

  return null;
}

// One legal document (Terms, Privacy or Cookies). Content lives in lib/legal.js.
export default function LegalPage({ doc }) {
  useEffect(() => {
    document.title = `${doc.title} · CSULends`;
    // A link like /cookies#usage opens at that section.
    const target = document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [doc]);

  return (
    <div className="legal-page">
      <AppHeader showSearch={false} />

      <main className="legal-main">
        <nav className="legal-tabs" aria-label="Legal documents">
          {LEGAL_DOCS.map((other) => (
            <Link
              key={other.path}
              to={other.path}
              aria-current={other.path === doc.path ? "page" : undefined}
            >
              {other.title}
            </Link>
          ))}
        </nav>

        <article>
          <header className="legal-head">
            <h1>{doc.title}</h1>
            <p className="legal-updated">Last updated {doc.updated}</p>
            <p className="legal-intro">{doc.intro}</p>
          </header>

          <nav className="legal-toc" aria-label="On this page">
            <strong>On this page</strong>
            <ol>
              {doc.sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`}>{section.title}</a>
                </li>
              ))}
            </ol>
          </nav>

          {doc.sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              className="legal-section"
            >
              <h2>
                {index + 1}. {section.title}
              </h2>
              {section.body.map((block, blockIndex) => (
                <Block key={blockIndex} block={block} />
              ))}
            </section>
          ))}
        </article>

        <p className="legal-back">
          <Link to="/settings">Back to Settings</Link>
        </p>
      </main>
    </div>
  );
}
