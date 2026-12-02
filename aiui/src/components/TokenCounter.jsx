// Shows how many tokens the last reply used; blinks while Ghost is thinking.


// If isThinking is true use isThinking and blinking. If False use TokenCounter class
const TokenCounter = ({tokens, isThinking}) => {
  return (
    <div className="token-counter-footer ">
      <div className= {isThinking ? "tokenCounter blinking" : "tokenCounter"}>
        {tokens.toLocaleString()} 
      </div>
    </div>
  )
}

export default TokenCounter