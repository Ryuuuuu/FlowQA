package local.flowqa.orders;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputType;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;
import java.util.Locale;

public class MainActivity extends Activity {
  static final int CART=0, DELIVERY=1, REVIEW=2, RECEIPT=3, CANCEL=4, CANCELLED=5;
  static final int BLUE=0xff365dfa, INK=0xff182340, GRAY=0xff58668a, MINT=0xff007950;
  static final int PRICE=18900;
  int stage, qty;
  boolean coupon,pickup,agree,failPayment,ordered;
  String color,recipient,phone,address,memo,code;
  ScrollView scroll;
  LinearLayout page;
  TextView alert;
  EditText nameField,phoneField,addressField,noteField,codeField;

  int dp(int x){return Math.round(getResources().getDisplayMetrics().density*x);}
  GradientDrawable bg(int color,int radius){
    GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));return d;
  }
  void append(View v,int height,int top){
    LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,height<0?-2:dp(height));
    p.topMargin=dp(top);page.addView(v,p);
  }
  TextView label(String t,int size,int color,boolean bold,int space){
    TextView v=new TextView(this);v.setText(t);v.setTextSize(size);v.setTextColor(color);
    if(bold)v.setTypeface(Typeface.DEFAULT_BOLD);
    append(v,-1,space);return v;
  }
  TextView body(String s){return label(s,15,GRAY,false,7);}
  LinearLayout row(){
    LinearLayout r=new LinearLayout(this);r.setGravity(Gravity.CENTER);r.setOrientation(LinearLayout.HORIZONTAL);
    append(r,47,10);return r;
  }
  void button(LinearLayout r,String text,boolean primary,Runnable action){
    Button b=new Button(this);b.setAllCaps(false);b.setText(text);b.setTextSize(15);
    b.setTypeface(Typeface.DEFAULT_BOLD);b.setTextColor(primary?Color.WHITE:BLUE);
    b.setPadding(dp(3),0,dp(3),0);b.setMinWidth(0);b.setMinimumWidth(0);
    b.setBackground(bg(primary?BLUE:0xffedf2ff,12));
    b.setOnClickListener(v->action.run());
    LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,-1,1);
    if(r.getChildCount()!=0)p.leftMargin=dp(8);
    r.addView(b,p);
  }
  void primary(String t,Runnable action){button(row(),t,true,action);}
  EditText field(String name,String value){
    EditText e=new EditText(this);e.setSingleLine(true);e.setHint(name);e.setContentDescription(name);
    e.setTextSize(16);e.setTextColor(INK);e.setHintTextColor(GRAY);e.setPadding(dp(13),0,dp(13),0);
    e.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
    e.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    e.setText(value);e.setSelectAllOnFocus(true);
    // USB 키 입력 중에는 키보드가 다음 요소를 가리지 않도록 한다. 길게 누르면 직접 입력할 수 있다.
    e.setShowSoftInputOnFocus(false);
    e.setOnLongClickListener(v->{
      e.setShowSoftInputOnFocus(true);e.requestFocus();
      ((InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).showSoftInput(e,0);return true;
    });
    e.setBackground(bg(0xfff1f4fa,11));append(e,48,9);return e;
  }
  void status(){alert=label("",15,0xffc03752,true,12);alert.setVisibility(View.GONE);}
  void error(String s){alert.setVisibility(View.VISIBLE);alert.setTextColor(0xffc03752);alert.setText(s);}
  String won(int n){return String.format(Locale.KOREA,"%,d원",n);}
  int fee(){return pickup||qty==0||qty*PRICE>=30000?0:3000;}
  int discount(){return coupon?qty*PRICE/10:0;}
  int total(){return qty*PRICE+fee()-discount();}
  void price(){
    body("상품 금액 "+won(qty*PRICE));
    body("배송비 "+won(fee()));
    if(coupon)body("쿠폰 할인 "+won(discount()));
    label("합계 "+won(total()),22,BLUE,true,8);
  }
  void reset(){
    qty=1;color="네이비";coupon=pickup=agree=failPayment=ordered=false;
    recipient=phone=address=memo=code="";
    show(CART);
  }
  @Override public void onCreate(Bundle state){
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    scroll=new ScrollView(this);scroll.setFillViewport(true);
    scroll.setBackgroundColor(Color.WHITE);
    page=new LinearLayout(this);page.setOrientation(LinearLayout.VERTICAL);
    page.setFocusableInTouchMode(true);page.setPadding(dp(21),dp(42),dp(21),dp(46));
    scroll.addView(page);setContentView(scroll);reset();
  }
  @Override public void onNewIntent(Intent intent){super.onNewIntent(intent);reset();}
  @Override public void onBackPressed(){
    if(stage==DELIVERY){readFields();show(CART);}
    else if(stage==REVIEW)show(DELIVERY);
    else if(stage==CANCEL)show(RECEIPT);
    else super.onBackPressed();
  }
  void show(int s){
    stage=s;
    ((InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(page.getWindowToken(),0);
    page.removeAllViews();page.requestFocus();
    label("mono.    /    주문 연습    ·    실제 결제 없음",13,BLUE,true,3);
    label(new String[]{"장바구니","수령 정보","주문 확인","주문 완료","취소 확인","취소 완료"}[s],25,INK,true,11);
    if(s==CART)cart();
    else if(s==DELIVERY)delivery();
    else if(s==REVIEW)review();
    else if(s==RECEIPT){
      label("가상 주문이 접수됐어요",19,MINT,true,20);
      body("접수 수량 "+qty+"개");body("주문 내역 1건");
      body("결제 금액 "+won(total()));body(pickup?"매장 수령 예약":"배송 준비 중");
      primary("주문 취소",()->show(CANCEL));
      button(row(),"처음부터",false,this::reset);
    }else if(s==CANCEL){
      body("이 가상 주문을 취소할까요?");
      primary("취소 확정",()->{ordered=false;show(CANCELLED);});
      button(row(),"주문 유지",false,()->show(RECEIPT));
    }else{
      label("주문이 취소됐어요",19,MINT,true,20);
      body("환불 금액 "+won(total()));body("처리 중인 주문 0건");
      primary("처음부터",this::reset);
    }
    scroll.post(()->scroll.scrollTo(0,0));
  }
  void cart(){
    if(qty==0){body("장바구니가 비었습니다");primary("다시 담기",this::reset);return;}
    TextView item=label("미니 스피커   /   "+color+"   ·   "+qty+"개",17,INK,true,13);
    item.setBackground(bg(0xffe9efff,13));item.setPadding(dp(15),dp(15),dp(15),dp(15));
    LinearLayout q=row();
    button(q,"수량 줄이기",false,()->{if(qty<=1){error("최소 수량은 1개입니다");return;}qty--;show(CART);});
    button(q,"수량 늘리기",false,()->{if(qty>=3){error("최대 수량은 3개입니다");return;}qty++;show(CART);});
    button(q,"상품 삭제",false,()->{qty=0;coupon=false;show(CART);});
    LinearLayout colors=row();
    button(colors,"네이비",color.equals("네이비"),()->{color="네이비";show(CART);});
    button(colors,"크림",color.equals("크림"),()->{color="크림";show(CART);});
    button(colors,"라일락",false,()->error("라일락은 품절입니다"));
    status();
    codeField=field("쿠폰 코드",code);
    LinearLayout c=row();
    button(c,"쿠폰 적용",false,()->{
      code=codeField.getText().toString().trim();
      if(coupon){error("이미 적용된 쿠폰입니다");return;}
      if(!code.equalsIgnoreCase("MONO10")){error("유효하지 않은 쿠폰입니다");return;}
      coupon=true;show(CART);
    });
    if(coupon)button(c,"쿠폰 해제",false,()->{coupon=false;code="";show(CART);});
    price();
    primary("주문하기",()->show(DELIVERY));
    body("3만원 이상 무료 배송 · 연습 쿠폰 MONO10");
  }
  void readFields(){
    recipient=nameField.getText().toString().trim();phone=phoneField.getText().toString().trim();
    if(!pickup)address=addressField.getText().toString().trim();
    memo=noteField.getText().toString().trim();
  }
  void delivery(){
    LinearLayout methods=row();
    button(methods,"택배 배송",!pickup,()->{readFields();pickup=false;show(DELIVERY);});
    button(methods,"매장 수령",pickup,()->{readFields();pickup=true;show(DELIVERY);});
    nameField=field("수령인",recipient);phoneField=field("연락처",phone);
    if(!pickup)addressField=field("배송 주소",address);else body("픽업 장소 · 연습 매장");
    noteField=field("요청 사항",memo);status();
    primary("다음 단계",()->{
      readFields();
      if(recipient.isEmpty()){error("수령인을 입력하세요");return;}
      if(!phone.matches("010[0-9]{8}")){error("연락처는 010으로 시작하는 11자리입니다");return;}
      if(!pickup&&address.isEmpty()){error("배송 주소를 입력하세요");return;}
      show(REVIEW);
    });
    button(row(),"장바구니로",false,()->{readFields();show(CART);});
    body("가상 정보만 사용하세요. 입력란을 길게 누르면 키보드가 열립니다.");
  }
  void review(){
    body("미니 스피커   /   "+color+"   ·   "+qty+"개");
    body("수령인 "+recipient);body("연락처 "+phone);
    body(pickup?"픽업 장소 · 연습 매장":"배송지 "+address);
    if(!memo.isEmpty())body("요청 "+memo);
    price();status();
    LinearLayout controls=row();
    button(controls,"정보 수정",false,()->show(DELIVERY));
    button(controls,failPayment?"승인 모드":"거절 모드",false,()->{failPayment=!failPayment;show(REVIEW);});
    CheckBox consent=new CheckBox(this);
    consent.setText("주문 내용 동의");consent.setChecked(agree);consent.setTextColor(INK);
    consent.setOnCheckedChangeListener((v,value)->agree=value);append(consent,44,5);
    primary("가상 결제",()->{
      if(ordered)return;
      if(!agree){error("주문 내용에 동의해 주세요");return;}
      if(failPayment){error("가상 결제가 거절됐어요");return;}
      ordered=true;show(RECEIPT);
    });
  }
}
