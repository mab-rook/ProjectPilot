/*
 * ProjectPilot guides: the chapter guide, research-method explainers and data-analysis explainers.
 * One source for both the website (docs/guides.html) and the WhatsApp bot (bot/src/flow.js).
 * Each entry explains an idea, lists what a panel tends to ask, and the common mistakes.
 * It never gives text to copy into a project.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ProjectGuides = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SECTIONS = [
    {
      id: 'chapters',
      title: 'Chapter guide',
      button: 'Chapter guide',
      intro: 'Most Nigerian undergraduate projects use five chapters. Your department may merge or split some of them, so check its format first.',
      items: [
        {
          id: 'ch1', title: 'Chapter 1: Introduction',
          what: 'Says what problem you studied and why it matters. It usually has: background, statement of the problem, aim and objectives, research questions or hypotheses, significance, scope and limitations, and definition of terms.',
          asks: ['What exactly is the problem, in one sentence?', 'How will you know you met each objective?', 'Why did you limit the study to this place or group?'],
          mistakes: ['Objectives that cannot be measured, such as "to understand" or "to know".', 'A problem statement that only says the topic is important.', 'A scope so wide the study cannot cover it.']
        },
        {
          id: 'ch2', title: 'Chapter 2: Literature review',
          what: 'Shows what is already known and where the gap is. It usually has a conceptual review (key ideas), a theoretical framework (the theory you lean on) and an empirical review (past studies and their findings), and ends with the gap your study fills.',
          asks: ['Which theory guides your study, and why that one?', 'What gap did you find in past studies?', 'How is your work different from the closest study you cited?'],
          mistakes: ['Summarising one paper after another without comparing them.', 'No clear gap at the end.', 'Mostly old sources when newer work exists.', 'Citing work in the text that is missing from the reference list.']
        },
        {
          id: 'ch3', title: 'Chapter 3: Methodology',
          what: 'Says how you did the study, clearly enough that someone else could repeat it. It usually covers research design, population, sample size and sampling technique, the instrument (questionnaire, interview guide, system or dataset), validity and reliability, how data was collected, and how it was analysed.',
          asks: ['Why this design and not another?', 'How did you arrive at your sample size?', 'Who checked your instrument, and how did you test its reliability?', 'Why this analysis method for this kind of data?'],
          mistakes: ['A sample size with no reason or formula behind it.', 'Naming a statistical test that does not fit the data.', 'Saying the instrument was "validated" without saying by whom or how.']
        },
        {
          id: 'ch4', title: 'Chapter 4: Results and discussion',
          what: 'Presents what you found, objective by objective or question by question. Each table or figure should be followed by what it shows and what it means. The discussion compares your findings with the studies in Chapter 2.',
          asks: ['Walk me through this table.', 'Does this result agree with past studies? Why or why not?', 'Which result surprised you?'],
          mistakes: ['Tables with no explanation under them.', 'Results that do not map back to the objectives.', 'Repeating the numbers in words instead of saying what they mean.']
        },
        {
          id: 'ch5', title: 'Chapter 5: Summary, conclusion and recommendations',
          what: 'Sums up the study and its findings, states the conclusions the findings support, gives recommendations that follow from them, and suggests further studies.',
          asks: ['Which finding supports this recommendation?', 'What would you do differently if you started again?', 'What should the next student study?'],
          mistakes: ['Bringing in new results that were not in Chapter 4.', 'Recommendations that do not come from your findings.', 'Conclusions stronger than the data allows.']
        }
      ]
    },
    {
      id: 'methods',
      title: 'Research methods',
      button: 'Research methods',
      intro: 'Short explainers on the method choices panels most often question.',
      items: [
        {
          id: 'design', title: 'Research design',
          what: 'The overall plan of the study. A survey design collects answers from many people at one time. An experimental design changes one thing and measures the effect. A case study looks deeply at one organisation, place or system. A descriptive design describes what is there without testing a cause.',
          asks: ['Why this design?', 'Can your design show cause and effect, or only a relationship?'],
          mistakes: ['Claiming a cause from a survey, which can only show a relationship.', 'Naming a design in Chapter 3 that the study did not actually follow.']
        },
        {
          id: 'sampling', title: 'Population, sample and sampling',
          what: 'The population is everyone your study is about. The sample is the part you actually studied. Probability sampling (simple random, stratified, systematic) gives everyone a known chance of being picked. Non-probability sampling (convenience, purposive, snowball) is easier but harder to generalise from. Many Nigerian projects use the Taro Yamane formula, n = N / (1 + N x e squared), where N is the population and e is the margin of error, often 0.05.',
          asks: ['How did you get your sample size?', 'How did you pick who was in the sample?', 'Can your results speak for the whole population?'],
          mistakes: ['Using a formula without stating the population size it was applied to.', 'Calling a convenience sample "random".', 'Generalising to a whole state from one department.']
        },
        {
          id: 'questionnaire', title: 'Designing a questionnaire',
          what: 'A questionnaire turns your research questions into items people can answer. Closed items (yes/no, multiple choice, Likert scale such as Strongly Agree to Strongly Disagree) are easy to analyse. Open items give richer answers but take longer to analyse. Each section should map to one research question.',
          asks: ['Which questions answer which research question?', 'Did you pilot-test it before using it?', 'Why a 4-point or 5-point scale?'],
          mistakes: ['Questions that ask two things at once.', 'Leading questions that push one answer.', 'Items that no research question needs.']
        },
        {
          id: 'validity', title: 'Validity and reliability',
          what: 'Validity asks: does the instrument measure what you meant? It is often checked by giving it to your supervisor and experts (face and content validity). Reliability asks: would it give the same result again? It is often checked with a pilot test and Cronbach\'s alpha, where a value of about 0.7 or higher is commonly accepted.',
          asks: ['Who checked your questionnaire, and what did they change?', 'What was your reliability coefficient, and on how many people?'],
          mistakes: ['Reporting a reliability value without saying how it was computed.', 'Running the pilot test on people who were also in the main sample.']
        },
        {
          id: 'qualitative', title: 'Interviews and qualitative data',
          what: 'Interviews and focus groups collect people\'s own explanations, not numbers. You record or note the answers, then group recurring ideas into themes (thematic analysis). Quotes from participants support each theme.',
          asks: ['How many people did you interview, and why stop there?', 'How did you get from raw answers to themes?'],
          mistakes: ['Listing quotes with no themes.', 'Counting answers as if they were a survey.']
        },
        {
          id: 'sdlc', title: 'System development methods',
          what: 'For projects that build software: the waterfall model goes through requirements, design, build, test and deploy in order. Agile and prototyping build in small loops and change as users give feedback. Your methodology chapter should say which model you followed and show its stages, for example with use-case and flow diagrams.',
          asks: ['Why this model?', 'How did you test the system, and with whom?', 'What are its limitations?'],
          mistakes: ['Naming agile but describing one long build with no feedback loops.', 'No testing section, or testing only by the developer.']
        }
      ]
    },
    {
      id: 'analysis',
      title: 'Data analysis',
      button: 'Data analysis',
      intro: 'What each common analysis is for, so you can explain your choice in the room.',
      items: [
        {
          id: 'descriptive', title: 'Descriptive statistics',
          what: 'Describe the data you collected. Frequencies and percentages for categories (for example gender or level). Mean and standard deviation for scores. The mean is the average; the standard deviation shows how spread out the answers are.',
          asks: ['What does this mean score tell us?', 'Why report a mean for this item?'],
          mistakes: ['A mean for categories such as gender or department.', 'Percentages that do not add up to 100.']
        },
        {
          id: 'chisquare', title: 'Chi-square test',
          what: 'Tests whether two categorical variables are related, for example level of study and use of the library. It works with counts in a table, not with means.',
          asks: ['Why chi-square and not a t-test?', 'What are your two variables?'],
          mistakes: ['Using it on mean scores.', 'Using it when many table cells have very small counts.']
        },
        {
          id: 'ttest', title: 't-test and ANOVA',
          what: 'Compare average scores between groups. A t-test compares two groups, for example male and female students. ANOVA compares three or more groups, for example 100, 200 and 300 level. If ANOVA finds a difference, a post-hoc test shows which groups differ.',
          asks: ['Which groups are you comparing?', 'Is the difference big enough to matter, or only significant?'],
          mistakes: ['Running many t-tests instead of one ANOVA.', 'Stopping at a significant ANOVA without saying which groups differ.']
        },
        {
          id: 'correlation', title: 'Correlation and regression',
          what: 'Correlation (often Pearson\'s r, from -1 to 1) shows whether two scores move together and how strongly. Regression goes further and estimates how much one or more variables predict another. Neither proves that one thing causes the other.',
          asks: ['Does this show cause?', 'What does your R squared mean in plain words?'],
          mistakes: ['Saying "X causes Y" from a correlation.', 'Reporting r or R squared without saying what it means for the study.']
        },
        {
          id: 'pvalue', title: 'Hypotheses and p-values',
          what: 'The null hypothesis says there is no effect or relationship. The p-value is how likely a result at least this strong would be if the null were true. Most projects reject the null when p is below 0.05. A small p-value does not say how big or important the effect is.',
          asks: ['What does p = 0.03 mean here?', 'Did you accept or reject the null, and what does that mean for your objective?'],
          mistakes: ['Saying the hypothesis was "proved".', 'Treating p = 0.06 as proof there is no effect.']
        },
        {
          id: 'mleval', title: 'Evaluating a machine learning model',
          what: 'Split the data so the model is tested on data it never saw (a train/test split, or k-fold cross-validation). Accuracy is the share of correct predictions. When one class is much rarer, also report precision (of those predicted positive, how many were), recall (of the real positives, how many were found), F1 and the confusion matrix. Compare against a simple baseline.',
          asks: ['How did you split your data?', 'What is the accuracy of always guessing the most common class?', 'Why this model and not a simpler one?'],
          mistakes: ['Testing on the training data.', 'Reporting only accuracy on unbalanced data.', 'No baseline to compare with.']
        }
      ]
    }
  ];

  function section(id) {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i];
    return null;
  }

  /** Format one entry as a WhatsApp message (WhatsApp shows *text* as bold). */
  function toWhatsApp(item) {
    var out = ['*' + item.title + '*', '', item.what, '', '*What a panel may ask*'];
    item.asks.forEach(function (q) { out.push('- ' + q); });
    out.push('', '*Common mistakes*');
    item.mistakes.forEach(function (m) { out.push('- ' + m); });
    return out.join('\n');
  }

  return { SECTIONS: SECTIONS, section: section, toWhatsApp: toWhatsApp };
});
