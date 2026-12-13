package local.flowqa.mono;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.*;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;

public final class MainActivity extends Activity {
    private LinearLayout page;
    private int stage=0;
    private final int ink=Color.rgb(24,32,57), blue=Color.rgb(53,92,247);
    private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
    private GradientDrawable panel(int color){
        GradientDrawable box=new GradientDrawable();
        box.setColor(color);box.setCornerRadius(dp(16));return box;
    }
    private void add(View view,int height,int top){
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,height<0?-2:dp(height));
        p.topMargin=dp(top);
        page.addView(view,p);
    }
    private TextView text(String value,int size,boolean strong,int top){
        TextView v=new TextView(this);
        v.setText(value);v.setTextColor(ink);v.setTextSize(size);
        if(strong)v.setTypeface(Typeface.DEFAULT_BOLD);
        add(v,-1,top);
        return v;
    }
    private void action(String label,int next){
        Button v=new Button(this);
        v.setAllCaps(false);v.setText(label);v.setTextColor(Color.WHITE);
        v.setTextSize(18);v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setBackground(panel(blue));v.setOnClickListener(b->show(next));
        add(v,58,22);
    }
    private void product(){
        TextView note=text("♫",90,true,22);note.setGravity(Gravity.CENTER);
        note.setPadding(0,dp(12),0,dp(12));
        note.setBackground(panel(Color.rgb(222,229,255)));note.setTextColor(blue);
        note.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        ScrollView scroll=new ScrollView(this);
        scroll.setBackgroundColor(Color.WHITE);
        page=new LinearLayout(this);page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(24),dp(50),dp(24),dp(64));
        scroll.addView(page);setContentView(scroll);
        show(0);
    }
    @Override public void onNewIntent(Intent intent){super.onNewIntent(intent);show(0);}
    @Override public void onBackPressed(){if(stage>0)show(stage-1);else super.onBackPressed();}
    private void show(int n){
        InputMethodManager ime=(InputMethodManager)getSystemService(Context.INPUT_METHOD_SERVICE);
        ime.hideSoftInputFromWindow(page.getWindowToken(),0);
        page.removeAllViews();stage=n;
        text("mono.   /   QA DEMO",16,true,8).setTextColor(blue);
        text(new String[]{"오늘의 추천","상품 검색","검색 결과","상품 상세","장바구니"}[n],30,true,26);
        if(n==0){
            action("상품 검색",1);product();
            text("나만의 사운드",23,true,19);
            text("헤드폰을 검색해 장바구니에 담아 보세요.",16,false,10);
        }else if(n==1){
            EditText query=new EditText(this);query.setHint("검색어 입력");query.setSingleLine();
            query.setContentDescription("검색창");add(query,60,20);
            text("‘헤드폰’ 또는 ‘headphones’를 입력하세요.",16,false,16);
            query.addTextChangedListener(new TextWatcher(){
                public void beforeTextChanged(CharSequence s,int st,int c,int a){}
                public void onTextChanged(CharSequence s,int st,int b,int c){}
                public void afterTextChanged(Editable s){
                    if(s.toString().equals("헤드폰")||s.toString().equalsIgnoreCase("headphones"))
                        query.postDelayed(()->{if(stage==1)show(2);},160);
                }
            });
        }else if(n==2){
            product();action("에어 헤드폰",3);text("189,000원",20,true,15);
        }else if(n==3){
            product();text("에어 헤드폰",23,true,20);text("189,000원",20,true,10);action("장바구니 담기",4);
        }else{
            text("에어 헤드폰",23,true,27);
            text("네이비   /   수량 1개",16,false,11);
            text("총 결제 금액    189,000원",20,true,30);
            text("장바구니에 담았어요",17,true,14).setTextColor(Color.rgb(0,136,93));
            action("처음으로",0);
        }
    }
}
